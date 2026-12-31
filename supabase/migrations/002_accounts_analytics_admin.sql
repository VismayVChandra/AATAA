-- 002_accounts_analytics_admin.sql
-- Wave 9: optional accounts, profiles, cloud state, analytics v2, achievements,
-- admin allowlist and account deletion. Builds on 001_game_events.sql.
--
-- Design notes (see README "Analytics & privacy"):
-- * The app is pass-the-phone: there are no networked multiplayer rooms, so no
--   multiplayer_rooms tables are created. Player join/leave are recorded as
--   analytics events with the real participant count.
-- * Live "online now" uses Supabase Realtime Presence (ephemeral), not a table.
-- * Cloud save mirrors the phone's `aataa.*` keys as per-key JSON rows, which
--   maps 1:1 to localStorage and makes last-write/merge straightforward.
-- * Clients never get raw analytics SELECT; only is_admin() roles do.

-- ============================================================================
-- 1. Admin allowlist + helper
-- ============================================================================
create table if not exists public.admin_users (
  email      text primary key,
  user_id    uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

insert into public.admin_users (email)
values ('vismay527@gmail.com')
on conflict (email) do nothing;

-- No client role may read the allowlist directly. is_admin() is SECURITY DEFINER
-- and still works; the table owner / SQL editor retain access.
alter table public.admin_users enable row level security;

-- SECURITY DEFINER so the RLS policies below can call it without recursive RLS
-- on admin_users. It only answers "is the current JWT email on the allowlist?".
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ============================================================================
-- 2. Profiles (one per auth user; auto-created on signup)
-- ============================================================================
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text unique,
  display_name text,
  avatar_emoji text not null default '🎮',
  avatar_url   text,
  bio          text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint username_len   check (username is null or char_length(username) between 3 and 20),
  constraint username_fmt   check (username is null or username ~ '^[a-z0-9_]+$'),
  constraint display_len     check (display_name is null or char_length(display_name) <= 40),
  constraint avatar_emoji_len check (char_length(avatar_emoji) between 1 and 8),
  constraint bio_len         check (bio is null or char_length(bio) <= 200)
);

alter table public.profiles enable row level security;

drop policy if exists "profiles are readable" on public.profiles;
create policy "profiles are readable"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "insert own profile" on public.profiles;
create policy "insert own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Auto-create a minimal profile the moment an auth user is created, so the
-- client never has to insert into profiles itself (and can't get the id wrong).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_emoji)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1)),
    coalesce(nullif(new.raw_user_meta_data ->> 'avatar_emoji', ''), '🎮')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 3. Cloud save: one JSON document per synced localStorage key
-- ============================================================================
create table if not exists public.cloud_data (
  user_id    uuid not null references auth.users (id) on delete cascade,
  key        text not null,
  payload    jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key),
  constraint cloud_key_len check (char_length(key) between 1 and 64)
);

alter table public.cloud_data enable row level security;

drop policy if exists "cloud_data own all" on public.cloud_data;
create policy "cloud_data own all"
  on public.cloud_data
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop trigger if exists cloud_data_touch on public.cloud_data;
create trigger cloud_data_touch before update on public.cloud_data
  for each row execute function public.touch_updated_at();

-- ============================================================================
-- 4. Analytics events v2 (general funnel + social + lifecycle events)
--    Insert-only for clients; admin-only read.
-- ============================================================================
create table if not exists public.analytics_events (
  id           uuid primary key default gen_random_uuid(),
  dedupe_key   text unique,
  user_id      uuid references auth.users (id) on delete set null,
  anon_id      text,
  session_id   text,
  event        text not null,
  game_id      text,
  lang         text check (lang in ('en', 'hi')),
  device       text check (device in ('mobile', 'tablet', 'desktop')),
  participants integer check (participants is null or participants between 1 and 100),
  duration_ms  integer check (duration_ms is null or duration_ms between 0 and 86400000),
  active_ms    integer check (active_ms   is null or active_ms   between 0 and 86400000),
  paused_ms    integer check (paused_ms   is null or paused_ms   between 0 and 86400000),
  completion   text check (completion is null or completion in ('completed', 'abandoned', 'restarted', 'exited')),
  meta         jsonb not null default '{}'::jsonb,
  occurred_at  timestamptz not null default now(),
  received_at  timestamptz not null default now()
);

create index if not exists ae_when      on public.analytics_events (occurred_at desc);
create index if not exists ae_event     on public.analytics_events (event, occurred_at desc);
create index if not exists ae_game      on public.analytics_events (game_id, occurred_at desc);
create index if not exists ae_user      on public.analytics_events (user_id);
create index if not exists ae_session   on public.analytics_events (session_id);

alter table public.analytics_events enable row level security;

revoke update, delete on public.analytics_events from anon, authenticated;
grant insert on public.analytics_events to anon, authenticated;
grant select on public.analytics_events to authenticated;

drop policy if exists "events insert" on public.analytics_events;
create policy "events insert"
  on public.analytics_events for insert
  to anon, authenticated
  with check (true);

drop policy if exists "events admin read" on public.analytics_events;
create policy "events admin read"
  on public.analytics_events for select
  to authenticated
  using (public.is_admin());

-- ============================================================================
-- 5. Game sessions: one row per actual play, for duration/completion reporting
-- ============================================================================
create table if not exists public.game_sessions (
  id           uuid primary key default gen_random_uuid(),
  dedupe_key   text unique,
  user_id      uuid references auth.users (id) on delete set null,
  anon_id      text,
  session_id   text,
  game_id      text not null,
  started_at   timestamptz not null default now(),
  ended_at     timestamptz,
  duration_ms  integer check (duration_ms is null or duration_ms between 0 and 86400000),
  active_ms    integer check (active_ms   is null or active_ms   between 0 and 86400000),
  paused_ms    integer check (paused_ms   is null or paused_ms   between 0 and 86400000),
  participants integer check (participants is null or participants between 1 and 100),
  lang         text check (lang in ('en', 'hi')),
  device       text check (device in ('mobile', 'tablet', 'desktop')),
  status       text not null default 'started'
                 check (status in ('started', 'completed', 'abandoned')),
  meta         jsonb not null default '{}'::jsonb
);

create index if not exists gs_game_when on public.game_sessions (game_id, started_at desc);
create index if not exists gs_when      on public.game_sessions (started_at desc);
create index if not exists gs_user      on public.game_sessions (user_id);

alter table public.game_sessions enable row level security;

revoke update, delete on public.game_sessions from anon, authenticated;
grant insert, update on public.game_sessions to anon, authenticated;
grant select on public.game_sessions to authenticated;

-- A session row is append/finish-only from the client. The dedupe_key is the
-- client's play id, so a retried finish is an upsert on the same row.
drop policy if exists "sessions insert" on public.game_sessions;
create policy "sessions insert"
  on public.game_sessions for insert
  to anon, authenticated
  with check (true);

drop policy if exists "sessions finish" on public.game_sessions;
create policy "sessions finish"
  on public.game_sessions for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "sessions admin read" on public.game_sessions;
create policy "sessions admin read"
  on public.game_sessions for select
  to authenticated
  using (public.is_admin());

-- ============================================================================
-- 6. Achievements (definitions + earned rows)
-- ============================================================================
create table if not exists public.achievements (
  code        text primary key,
  name        text not null,
  description text not null,
  icon        text not null default '🏅',
  sort        int not null default 0,
  criteria    jsonb not null default '{}'::jsonb
);

insert into public.achievements (code, name, description, icon, sort, criteria) values
  ('first_game',    'First Game',     'Play your first game on AATAA.',                 '🎮', 1, '{"plays":1}'),
  ('party_starter', 'Party Starter',  'Complete five games with the crew.',             '🎉', 2, '{"plays":5}'),
  ('explorer',      'Explorer',       'Try five different games.',                      '🧭', 3, '{"distinct_games":5}'),
  ('regular',       'Regular',        'Play on multiple days.',                         '📅', 4, '{"active_days":2}'),
  ('marathon',      'Marathon',       'Spend 60 cumulative minutes playing.',           '⏱️', 5, '{"active_minutes":60}'),
  ('social_star',   'Social Star',    'Take part in several group sessions.',          '🌟', 6, '{"group_sessions":3}')
on conflict (code) do nothing;

alter table public.achievements enable row level security;
drop policy if exists "achievements readable" on public.achievements;
create policy "achievements readable"
  on public.achievements for select to anon, authenticated using (true);

create table if not exists public.user_achievements (
  user_id   uuid not null references auth.users (id) on delete cascade,
  code      text not null references public.achievements (code) on delete cascade,
  earned_at timestamptz not null default now(),
  meta      jsonb not null default '{}'::jsonb,
  primary key (user_id, code)
);

alter table public.user_achievements enable row level security;

drop policy if exists "ua read own" on public.user_achievements;
create policy "ua read own"
  on public.user_achievements for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "ua insert own" on public.user_achievements;
create policy "ua insert own"
  on public.user_achievements for insert
  to authenticated
  with check (user_id = auth.uid());

-- ============================================================================
-- 7. Account deletion RPC (clients cannot delete auth.users directly)
--    Cascades remove profile, cloud_data and user_achievements; analytics
--    rows are kept but their user_id is set NULL.
-- ============================================================================
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- ============================================================================
-- 7b. Explicit table privileges.
--     This Supabase project does not auto-grant new public tables to the client
--     roles, so grants are stated here. RLS policies still restrict ROW access.
-- ============================================================================
-- profiles: anyone may read public profile cards; only the owner writes theirs
grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;
-- cloud save: fully row-scoped by RLS to auth.uid()
grant select, insert, update, delete on public.cloud_data to authenticated;
-- achievements: definitions are public; earned rows are owner-scoped
grant select on public.achievements to anon, authenticated;
grant select, insert on public.user_achievements to authenticated;
-- analytics_events / game_sessions grants are declared next to their tables
-- (insert for visitors; select only matters for the admin RLS policy).
-- admin_users intentionally has NO grant to anon/authenticated.

-- ============================================================================
-- 8. Admin reporting views (read only through is_admin via RLS on base tables;
--    security_invoker keeps the caller's permissions, so non-admins see nothing)
-- ============================================================================
create or replace view public.admin_game_performance
with (security_invoker = true) as
select
  g.game_id,
  count(*) filter (where g.status = 'started')                                   as starts,
  count(*) filter (where g.status = 'completed')                                 as completions,
  count(*) filter (where g.status = 'abandoned')                                 as abandonments,
  round(avg(g.active_ms) filter (where g.status = 'completed'))                  as avg_active_ms,
  round(100.0 * count(*) filter (where g.status = 'completed')
        / nullif(count(*), 0), 1)                                                as completion_pct,
  round(avg(g.participants))                                                      as avg_players
from public.game_sessions g
where public.is_admin()
group by g.game_id;

create or replace view public.admin_daily_activity
with (security_invoker = true) as
select
  date_trunc('day', e.occurred_at)::date                                         as day,
  count(*)                                                                        as events,
  count(distinct e.session_id)                                                     as sessions,
  count(distinct e.user_id)                                                       as users,
  count(distinct e.anon_id) filter (where e.user_id is null)                      as anon_visitors
from public.analytics_events e
where public.is_admin()
group by 1
order by 1 desc;

-- Profiles mirror auth.users 1:1 (the signup trigger creates them), so counting
-- profiles avoids reading the protected auth schema. The outer WHERE keeps the
-- single aggregate row hidden from non-admins under security_invoker.
create or replace view public.admin_overview
with (security_invoker = true) as
select o.* from (
  select
    (select count(*) from public.profiles)                                       as total_accounts,
    (select count(*) from public.game_sessions)                                  as total_game_sessions,
    (select count(*) from public.game_sessions where status = 'completed')       as total_completed,
    (select count(distinct session_id) from public.analytics_events
       where occurred_at > now() - interval '24 hours')                          as sessions_24h,
    (select count(*) from public.analytics_events
       where event = 'website_opened' and occurred_at > now() - interval '24 hours') as visits_24h
) o
where public.is_admin();

revoke all on public.admin_game_performance from anon;
revoke all on public.admin_daily_activity from anon;
revoke all on public.admin_overview from anon;
grant select on public.admin_game_performance, public.admin_daily_activity, public.admin_overview
  to authenticated;

-- ============================================================================
-- 9. Realtime: admin live feed subscribes to new analytics events.
--    Optional: ignore if the publication/permission is unavailable.
-- ============================================================================
do $$
begin
  alter publication supabase_realtime add table public.analytics_events;
exception
  when duplicate_object then null;
  when others then null;
end $$;
