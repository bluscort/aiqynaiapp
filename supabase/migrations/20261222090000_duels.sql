-- Private, short-lived matches. Public leaderboard ids are addresses, never credentials.
create table public.leaderboard_duels (
  id uuid primary key default gen_random_uuid(),
  host text not null references public.leaderboard(public_id) on delete cascade,
  guest text not null references public.leaderboard(public_id) on delete cascade,
  check (host <> guest),
  state text not null default 'pending',
  -- Distinguish a new invitation from a previous match closed in the same millisecond.
  ordinal bigint generated always as identity,
  created_ms bigint not null,
  deadline bigint not null,
  questions jsonb not null check (jsonb_array_length(questions) = 5),
  turn int not null default 0,
  picks int[] not null default array[null,null]::integer[],
  scores int[] not null default array[0,0],
  winners int[] not null default '{}',
  reveal_until bigint not null default 0,
  dismissed text[] not null default '{}'
);
alter table public.leaderboard_duels enable row level security;
revoke all on public.leaderboard_duels from public, anon, authenticated;
create index duel_host on public.leaderboard_duels(host, ordinal desc);
create index duel_guest on public.leaderboard_duels(guest, ordinal desc);
create index duel_age on public.leaderboard_duels(created_ms);

-- The edge function authenticates the install, supplies the quiz and filters commands.
-- A single row lock orders competing submissions, including retries after a reconnect.
create or replace function public.leaderboard_duel(
  p_hash text, p_action text, p_target text default null, p_id uuid default null,
  p_turn integer default null, p_choice integer default null, p_questions jsonb default null
) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  d public.leaderboard_duels%rowtype;
  me text;
  other_id text;
  other_name text;
  seat integer;
  t bigint := floor(extract(epoch from clock_timestamp()) * 1000);
  q jsonb;
  won jsonb;
  changed boolean := false;
begin
  select public_id into me from leaderboard where player_hash = p_hash and not hidden;
  if me is null then return jsonb_build_object('error','not_joined'); end if;

  if p_action = 'invite' then
    if p_target is null or p_target = me then return jsonb_build_object('error','unavailable'); end if;
    -- Both participants are locked in the same order even for simultaneous cross-invites.
    perform 1 from leaderboard where public_id in (me,p_target) order by public_id for update;
    t := floor(extract(epoch from clock_timestamp()) * 1000);
    if not exists (select 1 from leaderboard where public_id = p_target and not hidden)
      or exists (select 1 from leaderboard_reports r join leaderboard l on r.reporter_hash = l.player_hash
        where (l.public_id = me and r.public_id = p_target) or (l.public_id = p_target and r.public_id = me))
      then return jsonb_build_object('error','unavailable'); end if;
    delete from leaderboard_duels where created_ms < t - 86400000;
    if exists (select 1 from leaderboard_duels where
        ((state in ('pending','playing') and greatest(deadline,reveal_until) > t and
         (host in (me,p_target) or guest in (me,p_target)))
        or (host = me and guest = p_target and created_ms > t - 15000)))
      then return jsonb_build_object('error','busy'); end if;
    insert into leaderboard_duels(host,guest,created_ms,deadline,questions)
      values(me,p_target,t,t+45000,p_questions) returning * into d;
  else
    select * into d from leaderboard_duels
      where (host = me or guest = me)
        and (id = p_id or (p_id is null and p_action = 'sync' and created_ms > t - 86400000))
      order by ordinal desc limit 1 for update;
    if not found or me = any(d.dismissed) then return jsonb_build_object('match',null); end if;
    t := floor(extract(epoch from clock_timestamp()) * 1000);
  end if;

  seat := case when me = d.host then 1 else 2 end;
  other_id := case when seat = 1 then d.guest else d.host end;
  select name into other_name from leaderboard where public_id = other_id and not hidden;
  if other_name is null or exists (select 1 from leaderboard_reports r join leaderboard l on r.reporter_hash = l.player_hash
      where (l.public_id = me and r.public_id = other_id) or (l.public_id = other_id and r.public_id = me)) then
    delete from leaderboard_duels where id = d.id;
    return jsonb_build_object('match',null);
  end if;

  if d.state = 'pending' and p_action <> 'invite' then
    if t >= d.deadline then d.state := 'expired';
    elsif seat = 2 and p_action = 'accept' then
      d.state := 'playing';
      d.deadline := t+63000; -- 3 s countdown, 60 s match
    elsif seat = 2 and p_action = 'decline' then d.state := 'declined';
    elsif seat = 1 and p_action = 'cancel' then d.state := 'cancelled';
    end if;
    changed := d.state <> 'pending';
  end if;

  if d.state = 'playing' then
    if d.reveal_until > 0 and t >= d.reveal_until then
      if d.turn = 4 then d.state := 'done';
      else
        d.turn := d.turn + 1;
        d.picks := array[null,null]::integer[];
        d.reveal_until := 0;
      end if;
      changed := true;
    end if;
    if t >= d.deadline and t >= d.reveal_until then
      d.state := 'done';
      changed := true;
    end if;
    if d.state = 'playing' and p_action = 'answer' and t >= d.deadline - 60000
        and t < d.deadline and d.reveal_until = 0 and p_turn = d.turn
        and d.picks[seat] is null and p_choice between 0 and 3 then
      d.picks[seat] := p_choice;
      if p_choice = (d.questions->d.turn->>'answer')::integer then
        d.scores[seat] := d.scores[seat]+1;
        d.winners[d.turn+1] := seat;
      elsif d.picks[3-seat] is not null then
        d.winners[d.turn+1] := 0;
      end if;
      if d.winners[d.turn+1] is not null then d.reveal_until := t+1600; end if;
      changed := true;
    end if;
  end if;
  if p_action = 'dismiss' and d.state not in ('playing','pending') then
    update leaderboard_duels set dismissed = array_append(dismissed,me), state = d.state where id = d.id;
    return jsonb_build_object('match',null);
  end if;
  if changed then
    update leaderboard_duels set state = d.state, deadline = d.deadline, turn = d.turn,
      picks = d.picks, scores = d.scores, winners = d.winners, reveal_until = d.reveal_until
      where id = d.id;
  end if;

  if d.state = 'playing' and t >= d.deadline - 60000 then
    q := d.questions->d.turn;
    if d.reveal_until = 0 then q := q - 'answer'; end if;
  end if;
  select coalesce(jsonb_agg(d.questions -> (i-1) ->> 'subject'), '[]'::jsonb)
    into won from generate_subscripts(d.winners,1) i where d.winners[i] = seat;
  return jsonb_build_object('match', jsonb_build_object(
    'id', d.id, 'state', d.state, 'outgoing', seat = 1, 'opponent', other_name,
    'opponentId',other_id, 'timeLeft', greatest(0,d.deadline-t), 'turn',d.turn,
    'question', q, 'selected', d.picks[seat],
    'opponentAnswered', d.picks[3-seat] is not null,
    'opponentChoice', case when d.reveal_until > 0 then d.picks[3-seat] end,
    'revealed', d.reveal_until > 0,
    'winner', case when d.winners[d.turn+1] = seat then 'user'
                   when d.winners[d.turn+1] = 3-seat then 'opponent' end,
    'score', d.scores[seat], 'opponentScore', d.scores[3-seat], 'won', won
  ));
end;
$$;
revoke all on function public.leaderboard_duel(text,text,text,uuid,integer,integer,jsonb) from public, anon, authenticated;
grant execute on function public.leaderboard_duel(text,text,text,uuid,integer,integer,jsonb) to service_role;
