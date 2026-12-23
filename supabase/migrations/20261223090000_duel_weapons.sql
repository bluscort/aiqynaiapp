-- Snapshot cosmetics when each player joins the match. Existing matches and
-- older clients with no weapon use the starter sword.
alter table public.leaderboard_duels
  add column host_weapon text,
  add column guest_weapon text;

-- Keep the existing match validation, row locks and scoring in one place.
alter function public.leaderboard_duel(text,text,text,uuid,integer,integer,jsonb) rename to leaderboard_duel_round;
revoke all on function public.leaderboard_duel_round(text,text,text,uuid,integer,integer,jsonb) from service_role;

create function public.leaderboard_duel(
  p_hash text, p_action text, p_target text default null, p_id uuid default null,
  p_turn integer default null, p_choice integer default null, p_questions jsonb default null,
  p_weapon text default 'sugar'
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  result jsonb;
  duel_id uuid;
  outgoing boolean;
  opponent_weapon text;
begin
  result := public.leaderboard_duel_round(p_hash,p_action,p_target,p_id,p_turn,p_choice,p_questions);
  duel_id := (result->'match'->>'id')::uuid;
  if duel_id is null then return result; end if;
  outgoing := (result->'match'->>'outgoing')::boolean;
  if p_action = 'invite' and outgoing then
    update leaderboard_duels set host_weapon = p_weapon where id = duel_id;
  elsif p_action = 'accept' and not outgoing and result->'match'->>'state' = 'playing' then
    update leaderboard_duels set guest_weapon = p_weapon where id = duel_id and guest_weapon is null;
  end if;
  select case when outgoing then guest_weapon else host_weapon end into opponent_weapon
    from leaderboard_duels where id = duel_id;
  return jsonb_set(result, '{match,opponentWeapon}', to_jsonb(coalesce(opponent_weapon, 'sugar')));
end;
$$;
revoke all on function public.leaderboard_duel(text,text,text,uuid,integer,integer,jsonb,text) from public, anon, authenticated;
grant execute on function public.leaderboard_duel(text,text,text,uuid,integer,integer,jsonb,text) to service_role;
