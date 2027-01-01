# Supabase setup

AATAA works fully without a backend. The only thing Supabase does today (Wave 8) is
collect **anonymous game counts** — which game was opened/started/ended, how long it
was played, whether it finished, and the language. No visitor ids, account ids, names
or prompts are stored.

The project is already wired in `js/stats.js`:

- Project URL: `https://krcbopibdrsaaorbaghn.supabase.co`
- Key: the **publishable** (`sb_publishable_…`) key, which is designed to be public in frontend code.
- Never put the **secret / service_role** key in `js/` or commit it.

## One-time setup: run the migrations in order

1. Open the SQL Editor for the project:
   <https://supabase.com/dashboard/project/krcbopibdrsaaorbaghn/sql/new>
2. Run [`migrations/001_game_events.sql`](migrations/001_game_events.sql) (anonymous game counts).
3. Run [`migrations/002_accounts_analytics_admin.sql`](migrations/002_accounts_analytics_admin.sql)
   (profiles, cloud save, analytics v2, game sessions, achievements, admin allowlist, account deletion).
4. Run [`migrations/003_presence_dashboard_achievements.sql`](migrations/003_presence_dashboard_achievements.sql)
   (live presence heartbeats, users reading their own sessions for the dashboard, server-side achievement checks).
5. Run [`migrations/004_presence_view_isolation_and_verify_cleanup.sql`](migrations/004_presence_view_isolation_and_verify_cleanup.sql)
   (makes the presence aggregate view return zero rows — not a zeroed row — to non-admins; removes test markers).
6. Run [`migrations/005_username_on_signup.sql`](migrations/005_username_on_signup.sql)
   (saves the guided @handle from signup metadata atomically, with a safe fallback if a handle races).
   All migrations are idempotent (`if not exists` / `create or replace`), so re-running is safe.

> **Privileges note:** this Supabase project does not auto-grant new public tables to the `anon`/`authenticated`
> roles. The migrations therefore grant table privileges explicitly; RLS policies still restrict which rows
> each role can reach. If you create future tables, grant them explicitly too.

## Admin dashboard

- URL after deploy: `https://aataa.vismaychandra.com/admin/` (the folder is `admin/index.html`).
- The allowlist is the `admin_users` table, seeded with `vismay527@gmail.com`. The matching **Auth user must
  exist**: either sign up once in the app with that email (email confirmation is off), or create the user under
  **Authentication → Users → Add user**. Then sign in at `/admin/`.
- The page itself is public static HTML, but every number is read through RLS and the `is_admin()` check; a
  non-admin login sees only "Not authorised".
- The dashboard shows KPIs, live visitors/games (from `presence_sessions`), game performance, a 30-day activity
  chart, a filterable event report with CSV export, and a live event feed. Run
  `select public.presence_prune();` (or let the dashboard call it) to remove heartbeats older than 5 minutes.

### Auth settings (Authentication → Sign In / Providers)

- **Email:** enabled. For the smoothest party-app testing, turn **Confirm email** OFF
  (the current project setting is off). The UI still handles the confirmation-required state.
- **Google:** optional, later. It needs a Google Cloud OAuth client; email/password ships first.
- The admin allowlist is seeded with `vismay527@gmail.com` inside migration 002.
  To add another admin later: `insert into public.admin_users(email) values ('them@example.com');`

### What the app uses

- `js/backend/sb.js` — tiny dependency-free Auth + PostgREST client (publishable key only).
- `js/backend/auth.js` — session, account screen, profile, data export, account deletion.
- `js/backend/sync.js` — cloud backup bundle (`cloud_data` row `key='bundle'`), first-login merge, offline-safe.
- The service-role/secret key is **never** used by the frontend and must never be committed.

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
