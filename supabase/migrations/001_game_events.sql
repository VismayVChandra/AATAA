-- 001_game_events.sql
-- Wave 8: anonymous game counts.
-- The browser can only INSERT events. Nobody (anon or logged-in users) can read
-- raw rows through the API; aggregate views are locked down and the admin
-- dashboard (later wave) will read through a protected role / edge function.
--
-- Run once in the Supabase SQL Editor:
--   https://supabase.com/dashboard/project/krcbopibdrsaaorbaghn/sql

create table if not exists public.game_events (
  id          uuid primary key,
  game        text not null check (game in ('likely','wyr','riddles','imposter','mystery','tod','charades',
                'whoami','bomb','twotruths','rank','never','reaction','forbidden','drawpass')),
  event       text not null check (event in ('opened','started','ended')),
  lang        text not null check (lang in ('en','hi')),
  seconds     integer check (seconds between 0 and 14400),
  completed   boolean,
  happened_at timestamptz not null check (happened_at <= now() + interval '1 day'),
  received_at timestamptz not null default now()
);

-- Admin/analytics queries filter by time range and by game + time.
create index if not exists game_events_when      on public.game_events (happened_at);
create index if not exists game_events_game_when on public.game_events (game, happened_at);

alter table public.game_events enable row level security;

-- No direct table access for any client role, then grant only the columns the
-- tracker sends. Both roles matter: visitors are `anon`; once accounts exist
-- (Wave 9) the same browser sends a logged-in user's `authenticated` role.
revoke all on public.game_events from anon, authenticated;
grant insert (id, game, event, lang, seconds, completed, happened_at)
  on public.game_events to anon, authenticated;

drop policy if exists "anyone can add an event" on public.game_events;
create policy "anyone can add an event"
  on public.game_events
  for insert
  to anon, authenticated
  with check (true);

-- Aggregate view for the SQL editor / future admin backend. security_invoker
-- means the view respects the caller's RLS; since clients have no SELECT on the
-- table, only the table owner / service role / SQL editor can read it.
create or replace view public.game_summary
with (security_invoker = true) as
select game,
  count(*) filter (where event = 'opened')  as opened,
  count(*) filter (where event = 'started') as started,
  case when game in ('charades','forbidden','likely','never','rank','reaction','riddles','twotruths','whoami')
       then count(*) filter (where event = 'ended' and completed) end as completed,  -- blank: game has no final screen
  round(avg(seconds) filter (where event = 'ended')) as avg_seconds
from public.game_events
group by game
order by started desc;

revoke all on public.game_summary from anon, authenticated;

-- Retention (run occasionally, or schedule with pg_cron if available):
-- delete from public.game_events where happened_at < now() - interval '12 months';
