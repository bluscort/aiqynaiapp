-- Leaderboard for AiqynAI: students who opted in, ranked by XP.
-- Only the `leaderboard` edge function (service role) touches this table: RLS is on with
-- no policies, so the public anon key shipped in the app cannot read or write it directly.

create table if not exists public.leaderboard (
  -- sha256 of the secret player id generated on the device; never sent back to clients
  player_hash text primary key,
  -- short random id that clients use to refer to a row (reports)
  public_id text not null unique default substr(md5(gen_random_uuid()::text), 1, 10),
  name text not null check (char_length(name) between 1 and 24),
  xp integer not null default 0 check (xp >= 0 and xp <= 10000000),
  level integer not null default 1 check (level >= 1),
  reports integer not null default 0,
  hidden boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists leaderboard_rank_idx on public.leaderboard (xp desc, updated_at asc) where not hidden;

-- One report per reporter per row.
create table if not exists public.leaderboard_reports (
  public_id text not null references public.leaderboard (public_id) on delete cascade,
  reporter_hash text not null,
  created_at timestamptz not null default now(),
  primary key (public_id, reporter_hash)
);

alter table public.leaderboard enable row level security;
alter table public.leaderboard_reports enable row level security;

-- Position of a player among visible rows (1 = first).
create or replace function public.leaderboard_rank(p_hash text)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select 1 + count(*)::integer
  from public.leaderboard o, public.leaderboard me
  where me.player_hash = p_hash
    and not o.hidden
    and (o.xp > me.xp or (o.xp = me.xp and o.updated_at < me.updated_at));
$$;

revoke all on function public.leaderboard_rank(text) from public, anon, authenticated;
grant execute on function public.leaderboard_rank(text) to service_role;
