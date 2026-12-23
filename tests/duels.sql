-- Run after the leaderboard migrations in a test database. No real users required.
begin;
do $$
declare
  questions jsonb := (select jsonb_agg(jsonb_build_object('subject','math','answer',2,'ru','{}'::jsonb))
                      from generate_series(1,5));
  a text := 'test-duel-a';
  b text := 'test-duel-b';
  c text := 'test-duel-c';
  aid text;
  bid text;
  cid text;
  game uuid;
  m jsonb;
begin
  insert into leaderboard(player_hash,name) values(a,'A') returning public_id into aid;
  insert into leaderboard(player_hash,name) values(b,'B') returning public_id into bid;
  insert into leaderboard(player_hash,name) values(c,'C') returning public_id into cid;
  assert leaderboard_duel('not-a-player','sync')->>'error' = 'not_joined';
  assert leaderboard_duel(a,'invite',aid,p_questions=>questions)->>'error' = 'unavailable';
  update leaderboard set hidden = true where public_id = cid;
  assert leaderboard_duel(a,'invite',cid,p_questions=>questions)->>'error' = 'unavailable';
  update leaderboard set hidden = false where public_id = cid;
  insert into leaderboard_reports values (aid,c,now());
  assert leaderboard_duel(a,'invite',cid,p_questions=>questions)->>'error' = 'unavailable';

  m := leaderboard_duel(a,'invite',bid,p_questions=>questions,p_weapon=>'rapier')->'match';
  game := (m->>'id')::uuid;
  assert m->>'state' = 'pending' and (m->>'outgoing')::boolean;
  assert m->>'opponentWeapon' = 'sugar';
  assert leaderboard_duel(b,'sync')->'match'->>'opponentWeapon' = 'rapier';
  assert leaderboard_duel(b,'sync')->'match'->>'opponent' = 'A';
  assert leaderboard_duel(b,'invite',aid,p_questions=>questions)->>'error' = 'busy';
  assert leaderboard_duel(c,'accept',p_id=>game)->'match' = 'null'::jsonb;
  assert leaderboard_duel(a,'accept',p_id=>game)->'match'->>'state' = 'pending';
  assert leaderboard_duel(b,'accept',p_id=>game,p_weapon=>'axe')->'match'->>'state' = 'playing';
  assert leaderboard_duel(b,'accept',p_id=>game,p_weapon=>'mallet')->'match'->>'opponentWeapon' = 'rapier';
  assert leaderboard_duel(a,'sync')->'match'->>'opponentWeapon' = 'axe';
  m := leaderboard_duel(a,'answer',null,game,0,2)->'match';
  assert m->'question' = 'null'::jsonb and m->'selected' = 'null'::jsonb;
  update leaderboard_duels set deadline = deadline - 4000 where id = game;
  m := leaderboard_duel(a,'sync')->'match';
  assert m->'question'->>'subject' = 'math' and not (m->'question' ? 'answer');
  m := leaderboard_duel(a,'answer',null,game,0,1)->'match';
  assert m->>'selected' = '1' and m->>'score' = '0';
  assert leaderboard_duel(a,'answer',null,game,0,2)->'match'->>'score' = '0';
  assert leaderboard_duel(b,'sync')->'match'->'opponentChoice' = 'null'::jsonb;
  m := leaderboard_duel(b,'answer',null,game,0,2)->'match';
  assert m->>'winner' = 'user' and m->>'score' = '1' and m->'question'->>'answer' = '2';
  for round_idx in 1..4 loop
    update leaderboard_duels set reveal_until = 1 where id = game;
    m := leaderboard_duel(a,'answer',null,game,round_idx-1,2)->'match';
    assert (m->>'turn')::int = round_idx and m->'selected' = 'null'::jsonb;
    perform leaderboard_duel(a,'answer',null,game,round_idx,case when round_idx=1 then 0 else 2 end);
    m := leaderboard_duel(b,'answer',null,game,round_idx,case when round_idx=1 then 1 else 2 end)->'match';
    assert (m->>'revealed')::boolean and m->>'score' = '1';
    assert (m->>'opponentScore')::integer = round_idx-1;
  end loop;
  update leaderboard_duels set reveal_until = 1 where id = game;
  m := leaderboard_duel(a,'sync')->'match';
  assert m->>'state' = 'done' and m->>'score' = '3' and jsonb_array_length(m->'won')=3;
  perform leaderboard_duel(a,'dismiss',p_id=>game);
  assert leaderboard_duel(a,'sync')->'match' = 'null'::jsonb;
  assert leaderboard_duel(b,'sync')->'match'->>'state' = 'done';
  perform leaderboard_duel(b,'dismiss',p_id=>game);

  game := (leaderboard_duel(b,'invite',aid,p_questions=>questions)->'match'->>'id')::uuid;
  update leaderboard_duels set deadline=0 where id=game;
  assert leaderboard_duel(a,'accept',p_id=>game)->'match'->>'state' = 'expired';
  game := (leaderboard_duel(b,'invite',cid,p_questions=>questions)->'match'->>'id')::uuid;
  assert leaderboard_duel(c,'decline',p_id=>game)->'match'->>'state' = 'declined';
  game := (leaderboard_duel(c,'invite',bid,p_questions=>questions)->'match'->>'id')::uuid;
  assert leaderboard_duel(c,'cancel',p_id=>game)->'match'->>'state' = 'cancelled';
  -- The server deadline also ends an unanswered round. A late tap earns no point.
  update leaderboard_duels set created_ms = created_ms - 20000 where host = aid and guest = bid;
  game := (leaderboard_duel(a,'invite',bid,p_questions=>questions)->'match'->>'id')::uuid;
  perform leaderboard_duel(b,'accept',p_id=>game);
  update leaderboard_duels set deadline=0 where id=game;
  m := leaderboard_duel(a,'answer',null,game,0,2)->'match';
  assert m->>'state' = 'done' and m->>'score' = '0';
  assert leaderboard_duel(b,'sync')->'match'->>'state' = 'done';
  delete from leaderboard where player_hash = a;
  assert not exists(select 1 from leaderboard_duels where id=game);
end;
$$;
rollback;
