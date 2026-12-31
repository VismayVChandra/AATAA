# Supabase setup

AATAA works fully without a backend. The only thing Supabase does today (Wave 8) is
collect **anonymous game counts** — which game was opened/started/ended, how long it
was played, whether it finished, and the language. No visitor ids, account ids, names
or prompts are stored.

The project is already wired in `js/stats.js`:

- Project URL: `https://krcbopibdrsaaorbaghn.supabase.co`
- Key: the **publishable** (`sb_publishable_…`) key, which is designed to be public in frontend code.
- Never put the **secret / service_role** key in `js/` or commit it.

## One-time setup: create the table

1. Open the SQL Editor for the project:
   <https://supabase.com/dashboard/project/krcbopibdrsaaorbaghn/sql/new>
2. Paste the contents of [`migrations/001_game_events.sql`](migrations/001_game_events.sql).
3. Run it. It is safe to run more than once (`if not exists` / `drop policy if exists`).

## Verify it works

- Play any game on the deployed site (or `http://localhost:8080`).
- In the SQL Editor run:

  ```sql
  select game, event, lang, seconds, completed, happened_at
  from public.game_events
  order by happened_at desc
  limit 20;
  ```

- Aggregated counts per game:

  ```sql
  select * from public.game_summary;
  ```

Events are queued in `localStorage` (`aataa.statq`, max 200) when offline or when the
table does not exist yet, and sent automatically when the connection returns. A retried
event keeps the same UUID, so it is counted once (the primary key rejects duplicates).

## What is stored

Game id, event (`opened` / `started` / `ended`), language, seconds played, finished or
not, and timestamps. Supabase's own server logs may still see IP addresses; the rows
themselves do not identify anyone.

## Limits / honesty notes

- The publishable key is public, so someone could post fake rows. Treat the numbers as
  indicative. Later waves add account-linked events, server-side validation and an
  admin dashboard.
- `completed` is only meaningful for games with a final results screen; the summary
  leaves it blank for the rest.
- A phone left open and visible keeps counting (capped at 4 hours per game).
- A game is lost from the counts only if the app is killed before its `ended` event is
  flushed and the 200-row queue is already full.

## Coming next (not in this migration)

Accounts, profiles, cloud save/sync, the full analytics event taxonomy, realtime
presence, the personal dashboard and the protected `/admin` dashboard are added in
later waves with their own numbered migrations.
