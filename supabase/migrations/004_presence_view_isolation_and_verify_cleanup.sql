-- 004_presence_view_isolation_and_verify_cleanup.sql
-- Fix: an aggregate view without GROUP BY emits one zero-row even when the
-- admin WHERE clause filters everything. Wrap the aggregate in a subquery and
-- apply is_admin() on the OUTER query so non-admins get ZERO rows (not zeros).
-- Also removes the clearly-marked synthetic rows created by the live test
-- scripts, keeping the admin dashboard's numbers real.

create or replace view public.admin_presence
with (security_invoker = true) as
select a.*
from (
  select
    count(*) filter (where p.last_seen > now() - interval '90 seconds')                                   as online_sessions,
    count(distinct p.visitor_id) filter (where p.last_seen > now() - interval '90 seconds')               as online_visitors,
    count(*) filter (where p.kind = 'game' and p.last_seen > now() - interval '90 seconds')               as active_game_sessions,
    coalesce(sum(p.participants) filter (where p.kind = 'game' and p.last_seen > now() - interval '90 seconds'), 0) as active_participants
  from public.presence_sessions p
) a
where public.is_admin();

revoke all on public.admin_presence from anon;
grant select on public.admin_presence to authenticated;

-- ---- one-time cleanup of live-verification markers (safe to re-run) ----
delete from public.game_sessions   where dedupe_key like 'v3-%' or dedupe_key like 'verify-gs-%';
delete from public.analytics_events where dedupe_key like 'verify-%';
delete from public.presence_sessions where session_id like 'verify-presence-%';
