-- 003_presence_dashboard_achievements.sql
-- Wave 10/11: live presence heartbeats, users reading their own sessions for the
-- personal dashboard, and server-side achievement evaluation. Builds on 002.

-- ============================================================================
-- 1. Presence: one heartbeat row per open tab. The client upserts its own
--    session_id every ~25s; "online" means last_seen within 90 seconds.
--    This is deliberately ephemeral and non-sensitive (no names, no prompts).
-- ============================================================================
create table if not exists public.presence_sessions (
  session_id   text primary key,
  visitor_id   text not null,
  user_id       uuid references auth.users (id) on delete set null,
  kind          text not null default 'site' check (kind in ('site', 'game')),
  game_id       text,
  participants  integer check (participants is null or participants between 1 and 100),
  page          text,
  device        text check (device in ('mobile', 'tablet', 'desktop')),
  started_at    timestamptz not null default now(),
  last_seen     timestamptz not null default now()
);

create index if not exists ps_last_seen on public.presence_sessions (last_seen desc);
create index if not exists ps_visitor   on public.presence_sessions (visitor_id);

alter table public.presence_sessions enable row level security;

-- Browser roles may heartbeat (insert/update ephemeral rows). Rows carry no
-- private data; admin-only read below is what protects the aggregate view.
grant insert, update on public.presence_sessions to anon, authenticated;
grant select on public.presence_sessions to authenticated;

drop policy if exists "presence heartbeat insert" on public.presence_sessions;
create policy "presence heartbeat insert"
  on public.presence_sessions for insert
  to anon, authenticated
  with check (true);

drop policy if exists "presence heartbeat update" on public.presence_sessions;
create policy "presence heartbeat update"
  on public.presence_sessions for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "presence admin read" on public.presence_sessions;
create policy "presence admin read"
  on public.presence_sessions for select
  to authenticated
  using (public.is_admin());

-- Aggregated live numbers for the admin dashboard. security_invoker keeps the
-- caller's RLS; the is_admin() filter hides the row from non-admins.
create or replace view public.admin_presence
with (security_invoker = true) as
select
  count(*) filter (where p.last_seen > now() - interval '90 seconds')                                   as online_sessions,
  count(distinct p.visitor_id) filter (where p.last_seen > now() - interval '90 seconds')               as online_visitors,
  count(*) filter (where p.kind = 'game' and p.last_seen > now() - interval '90 seconds')               as active_game_sessions,
  coalesce(sum(p.participants) filter (where p.kind = 'game' and p.last_seen > now() - interval '90 seconds'), 0) as active_participants
from public.presence_sessions p
where public.is_admin();

revoke all on public.admin_presence from anon;
grant select on public.admin_presence to authenticated;

-- Admin-only garbage collection for heartbeats older than 5 minutes.
create or replace function public.presence_prune()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  delete from public.presence_sessions where last_seen < now() - interval '5 minutes';
end;
$$;
revoke all on function public.presence_prune() from public;
grant execute on function public.presence_prune() to authenticated;

-- ============================================================================
-- 2. Personal dashboard: signed-in users may read their OWN event/session rows.
--    (The admin policies from 002 still let admins read everything; permissive
--    policies OR together.)
-- ============================================================================
drop policy if exists "events read own" on public.analytics_events;
create policy "events read own"
  on public.analytics_events for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "sessions read own" on public.game_sessions;
create policy "sessions read own"
  on public.game_sessions for select
  to authenticated
  using (user_id = auth.uid());

-- ============================================================================
-- 3. Server-side achievement evaluation from the caller's real game_sessions.
--    The client calls this after a sync; awards are inserted with ON CONFLICT
--    DO NOTHING, so it is safe to call repeatedly and cannot be spoofed with
--    fake client counters.
-- ============================================================================
create or replace function public.check_achievements()
returns setof public.user_achievements
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  completed int;
  distinct_games int;
  active_days int;
  active_ms bigint;
  group_sessions int;
begin
  if uid is null then raise exception 'not authenticated'; end if;

  select count(*) into completed
    from public.game_sessions g where g.user_id = uid and g.status = 'completed';
  select count(distinct g.game_id) into distinct_games
    from public.game_sessions g where g.user_id = uid and g.status = 'completed';
  select count(distinct date_trunc('day', g.started_at)) into active_days
    from public.game_sessions g where g.user_id = uid and g.status = 'completed';
  select coalesce(sum(g.active_ms), 0) into active_ms
    from public.game_sessions g where g.user_id = uid and g.status = 'completed';
  select count(*) into group_sessions
    from public.game_sessions g where g.user_id = uid and g.status = 'completed' and g.participants >= 2;

  insert into public.user_achievements (user_id, code, meta)
  select uid, a.code, jsonb_build_object('awarded_by', 'server', 'at', now())
  from public.achievements a
  where
       (a.code = 'first_game'    and completed >= 1)
    or (a.code = 'party_starter' and completed >= 5)
    or (a.code = 'explorer'      and distinct_games >= 5)
    or (a.code = 'regular'       and active_days >= 2)
    or (a.code = 'marathon'      and active_ms >= 3600000)
    or (a.code = 'social_star'   and group_sessions >= 3)
  on conflict (user_id, code) do nothing;

  return query select ua.* from public.user_achievements ua where ua.user_id = uid;
end;
$$;
revoke all on function public.check_achievements() from public;
grant execute on function public.check_achievements() to authenticated;
