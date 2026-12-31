# AATAA — party games for a bored crowd

**AATAA = All About The Adda, Always.** It is the game a group opens when it is bored and nobody knows
what to do: one phone, a few taps, and AATAA picks the games and runs them. (The name also sounds like *aata* —
Hindi for flour, and "comes" — as in *bore aata hai? AATAA shuru.*) *Adda* is the hangout where friends just are.

A pass-the-phone game hub. Tell it how many people, the age group, the vibe and the time you have,
and it recommends three games in order: **warm-up → main event → wildcard**.

- 100% static: plain HTML/CSS/JS. **Games need no backend, API keys or AI.** Optional anonymous game counts go to Supabase (see [`supabase/SETUP.md`](supabase/SETUP.md)); the site also includes the privacy-friendly Cloudflare Web Analytics beacon.
- Works **offline** after the first visit and can be **installed** to the home screen (PWA).
- Content (prompts, riddles, words) lives in `data/*.js`. Edit those files to add more.

## Features worth knowing about

- **The start flow** (home → setup → “reading the room” → lineup → how to play) is built to feel like an app: the home screen drifts away when you tap start,
  setup steps slide in the direction you are travelling with a “Step 2 of 6” title, one tap on a single-choice answer picks it and glides to the next
  question (Next/Continue is still there; multi-choice steps like vibe never auto-advance), buttons ripple from your fingertip, and the loading beat
  cycles through three status lines with everyone’s faces. How to play shows who is playing and whether the game fits the crowd size.
- **Game Night:** from the lineup, “Run the whole night” plans a ladder of games that fits your time and keeps one scoreboard
  (3/2/1 points per game, or tap an MVP) with a champion card at the end.
- **Make it personal:** one inside joke per friend (“is most likely to…”) that appears in Most Likely To and Truth or Dare.
- **No repeats:** prompts a phone has already shown come last (hashes only, stored in `localStorage`, key `aataa.mem`).
- **15 games**, including **Who Am I?** (phone on your forehead, friends see the emoji picture and name and give clues or yes/no answers; decks: places, famous people, characters, everyday stuff, animals, food, jobs), including **Don't Say It** (describe the word without the 4 banned ones, friends shout BUZZ if you slip) and **Draw & Pass**
  (a drawing version of telephone: draw, guess, draw, guess, then a reveal of how the word changed along the way).
- **Occasion packs:** an optional setup step (hostel night, road trip, team outing, wedding and functions, festival night, house party; the
  default is "Just hanging out"). It nudges which games are suggested (a road trip avoids games that need a table), mixes prompts written for
  that night into Truth or Dare, Never Have I Ever, Would You Rather and Most Likely To (with Hinglish), and adds themed cards to Don't Say It
  and Draw & Pass. Only occasions that suit the crowd are offered (no hostel night for kids).
- **Who's in the room:** setup asks how the group knows each other (close friends, family, just met, colleagues, kids). That picks the games
  (no “Rank your friends” for strangers, no Never Have I Ever for kids) and the prompts (ice-breakers for strangers, work-safe for colleagues).
- **Deep talk:** an optional vibe for friends and family that puts the honest, open-up prompts (still mild) ahead of the light ones.
- **🌶️ Spicy mode (optional, close friends 18+):** cheeky, flirty prompts about crushes, dating and love-life stories — never explicit, nothing sexual, nothing that targets anyone for being single or shy. It shows up when you pick an 18+ age group (18–25 or 25+) with close friends, needs a one-time group confirmation, and is never saved (off again when the app reopens). Spicy prompts are mixed one-for-one with the regular ones, starting with a regular one to warm up. Everything can be skipped.
- **Hinglish (optional):** English is the default. The `EN`/`HI` switch in the header (and a choice on the first setup screen) turns on Hinglish, which
  is Hindi written in English letters. Wave 4 closed the remaining Hinglish coverage gaps — the app now has 100% Hinglish coverage for UI strings, game prompts, riddles, mystery stories, bomb categories and forfeits, rules and taglines, and all app screens (home, setup, lineup, how-to-play, scoreboards and sheets). The choice is remembered. Anything without a translation
  (game names, brand words, a few wordplay riddles that only work in English) stays in English. The host voice prefers an Indian voice.
- **Fair Truth or Dare:** the spin gives everyone a turn before anyone goes twice (a turn tally is shown), no prompt repeats until the whole
  deck has been used, and the Done button unlocks after a few seconds so the answer is heard before anyone taps through.
- **Pause anywhere:** the ⏸ button in the header stops every timer (bomb fuse, charades clock, duel) and shows the rules. Timers run on the
  real clock, so they never drift, and switching apps pauses a running timer automatically. Each lineup card has a 🔄 Swap button.
- **Skip bad prompts:** Most Likely To, Never Have I Ever, Rank Your Friends and Riddle Rush each have a ⏭ Skip button.
- **Fair Imposter:** nobody is the imposter twice before everyone has been once. Caught imposters get one last guess at the crew word (can be turned off), points add up across rounds with a scoreboard, and there are 14 word categories plus "our own words".
- **Crew memory & rivalries (`js/crew.js`):** wins, points, games played and Imposter records are kept on the phone per player name. A reigning champion (with win streaks: "defends the crown! 3 in a row" or "takes the crown from…") shows on the home screen, lineup and results, career titles are earned (Master Liar, Born Detective, Serial Winner, Night Legend…), and the 🏆 hall of fame screen lists everyone. Nothing leaves the phone; "Reset our stats" erases it.
- **Result screens that fit the finish:** each result screen wears the game's own colour, and a verdict pill calls out how close it was (a tie, one point in it, a close pack, a runaway win). The next steps adapt to where you are: "One more round 🔁" or "Next up" from tonight's lineup for a single game, "🌙 Turn this into a Game Night" after a standalone round, "Continue the night ▶" inside Game Night, and the recap card at the end of the night. Every result screen also has Share, add/leave a friend and back to the games.
- **Game Night recap card:** when a Game Night ends, "🌙 See the night recap" shows a tall shareable picture (1080×1350): the champion with their streak and title, the rest of the leaderboard, the games played, the length of the night and a "Who's taking the crown next time?" line. Share it straight to the group chat or save it. It is drawn in the browser (`A.drawRecap` in `js/crew.js`), nothing is uploaded.
- **Easy for new users:** the home screen stays quiet — logo, the **All About The Adda, Always** mnemonic, "Bored? Don't know what to do? AATAA shuru.", one plain-English line on what it is, and one big start button (the 3 recipe steps happen in the wizard itself). "Same crowd as last time", resume Game Night and the moving games ticker stay, while the header drops the host-voice button at home. Setup can be skipped ("show me games"), the lineup puts the first game on top with a plain-English hint, a **See more games** button opens extra compatible games beyond the 3-game lineup (also on result screens), the extras (Game Night, game of the day) sit below it, and one-time tips explain the lineup and the ⏸ pause button.
- **Premium feel:** prompt cards spring in like dealt cards, dialogs rise like native sheets, scoreboard rows stagger in, leaderboard numbers count up, plus keyboard focus rings, dark native controls and tabular numbers. All motion respects reduced-motion settings.
- **Names people love:** adding a friend opens a fun sheet (type a name, pick a face, live "Hi, name!" preview) followed by a welcome moment with a funny title ("Name the Chaos Captain"), confetti and the host voice. The real-names screen lets everyone type their name and tap their face to change it.
- **A friend walks in mid-game:** the "➕ A friend just walked in" button on the end-of-round screens (Imposter, every scoreboard, Truth or Dare, Draw & Pass) and the Game Night hub adds a player (up to 12). They join from the next round; scores, turn order and the Game Night scoreboard all grow with them. Games with their own per-player state register `A.joinHook`.
- **A friend heads home:** at a full table the same button turns into "👋 Someone's leaving", and the add-friend sheet has a "Someone's leaving instead?" link. Pick the friend, tap "Say bye": their score goes with them, everyone else keeps theirs, Game Night points follow, and nobody can leave below a game's minimum (Imposter needs 4). Games with per-player state register `A.leaveHook(index)` next to `A.joinHook`.
- **Invite by QR (`js/qr.js`):** the clean QR button in the header (available on every screen outside a game, including home) and "Invite friends to AATAA" on the lineup show a big scannable code for the site address, with "Send the link", "Copy the link" and a full-screen mode for a whole room. The QR encoder is our own small, dependency-free implementation (byte mode, error correction M, versions 1 to 10), so it is drawn on the phone and works offline. It was checked against a real decoder for every length up to 210 characters.
- **Crew level, XP and badges (`js/progress.js`):** everything the crew plays earns XP (a game played, a new game tried, a finished round, a Game Night), stored only on this phone. Ten named levels (Silent Room, Ice Breakers, … AATAA Royalty) show as a pill on the home screen and a card in the hall of fame; the scoreboard shows "+25 XP" with a sliding bar, and a level-up or new badge gets a small celebration on a calm screen, never mid-game. 19 badges (Explorer, Night Owl, Sherlock, Wordsmith…) show how to earn each one. Levels unlock treats: party breaks (2), the Memes nicknames and two more twists (3), golden confetti (4), the Jackpot twist (5), Space nicknames (6). The recap card shows the crew level. "Reset our stats" clears it all.
- **Surprises (`js/surprise.js`, `data/twists.js`):** after a round (from level 2) a mild, silly **party break** can pop up ("{player}, 10-second acceptance speech…") worth 5 XP. In Game Night, from the second game on, a **twist** can appear: Double Points, Underdog Boost, The Heist, Crowd's Choice, Jackpot. They change the night scoreboard. A "Surprises: On/Off" switch in setup turns them all off. Both are in Hinglish too; `{p}`/`{q}` become player names and `{L}` a random letter.
- **Imposter, our own words:** the "✍️ Our own words" category lets one friend type the secret word (and a look-alike) in private. They sit out of the imposter draw that round, so nobody is spoiled. Two more categories: Desi vibes and Games & hobbies.
- **Game Night survives a reload:** the plan and scoreboard are kept on the phone for 12 hours; the home screen offers “Resume Game Night”.
- **Real names:** setup lets you type friends' real names instead of using nicknames.
- **Updates:** phones already running an older version get a “New version ready” banner (it never reloads mid-game by itself).
- **Host voice:** the 🗣️ button reads prompts aloud using the browser's built-in speech. Tap a prompt card to hear it again. It picks the most natural voice the phone has (neural/natural/online voices first, then Indian English/Hindi voices, skipping old robotic ones), speaks sentence by sentence with natural pauses and splits very long prompts so the phone never clips them, and tidies text for speech (emojis, dashes, "&", "vs", and "AATAA" spoken as a word). Still no network calls, no API keys and works offline.

## Font

Text uses **Plus Jakarta Sans** (variable, Latin subset), bundled in `fonts/` so every phone shows the same look and it
works offline. It is licensed under the SIL Open Font License; see `fonts/FONT-LICENSE.txt`.

## Run it locally

```powershell
python -m http.server 8080
```

Open http://localhost:8080 (or `http://<your-PC-ip>:8080` on a phone on the same Wi-Fi).
Opening `index.html` directly also works; only offline install needs a server.

## Deploy for free

Any static host works. Easiest options (all free, all give a free subdomain):

1. **Cloudflare Pages** / **Netlify** — drag and drop this folder in the dashboard.
2. **GitHub Pages** — push the folder to a repo, enable Pages on the `main` branch.

A custom domain is optional and is the only possible cost.

> After changing any file, bump `VERSION` in `sw.js` so installed copies pick up the update.

## Testing (run before every push)

Two checks, no installs needed:

```powershell
node tests/check.js
```

Checks that every script is in the offline list, that `VERSION` in `sw.js` was bumped when app files changed, and that every deck and game is
well formed (no duplicates, valid age and audience tags, enough prompts for each kind of crowd). It also guards the brand rule.

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080/tests/smoke.html`. It plays every game for every kind of crowd (friends, family, just met, colleagues, kids)
inside the real app and checks lineups, setup, fair turns, pause, dialogs and Game Night resume. The page turns green (PASS) or red (FAIL) and
lists what broke. Your saved preferences are backed up and restored.

## Adding content

| What | File |
|---|---|
| "Most likely to" prompts | `data/likely.js` |
| Would-you-rather pairs | `data/wyr.js` |
| Riddles | `data/riddles.js` |
| Imposter word pairs | `data/words.js`, `data/words2.js` |
| Party breaks and Game Night twists | `data/twists.js` |
| Nickname packs (some unlock with the crew level via `lv`) | `data/packs.js` |
| Bomb categories + forfeits | `data/bomb.js` |
| Charades decks | `data/charades.js` |
| Mystery stories | `data/mystery.js` |
| Truth / Dare / Chaos | `data/tod.js` |
| Nickname packs (Avengers…) | `data/packs.js` |
| Don't Say It cards (word + 4 banned words) | `data/forbidden.js` |
| Draw & Pass words | `data/draw.js` |
| Who Am I? cards | `data/whoami.js` (`[emoji, name]` pairs) |
| Rank Your Friends prompts | `data/rank.js` |
| Never Have I Ever statements | `data/never.js` |
| Two Truths & a Lie topic nudges | `data/twotruths.js` |
| "AATAA of the day" twists | `data/daily.js` |
| Extra content for the base decks | `data/more.js` (add to the existing arrays) |

Hinglish: `data/hi-tod.js` and `data/hi-games.js` hold a map of `"English prompt": "Hinglish prompt"`. To translate a new prompt, add its exact
English text as the key. `data/hi-more.js` has the same map for riddles, mysteries, bomb categories and forfeits. `data/hi-ui.js` holds `hiGames`
(tagline and 3 rules per game, same `<b>` markup) and `hiUI` (`exact` phrases and `rx` patterns for lines with a name or number); Wave 4 closed the remaining Hinglish coverage gaps, so the app now has 100% Hinglish coverage. the app's
screens are translated as they appear, so game code needn't wrap labels. `node tests/check.js` flags translations whose English prompt no longer exists. Hinglish prompts should avoid
gender-specific verbs where they can (use "jaaye" rather than "jayega").

Age tiers: a plain string is for everyone; `{ t: "text", m: 1 }` needs 18+, `m: 2` needs 25+.

Occasions: add `o: ["roadtrip"]` to an item to make it appear only on that occasion (ids: `hostel`, `roadtrip`, `team`, `wedding`, `festival`, `party`).
Themed prompts live in `data/occasions.js` with their Hinglish next to them; the list of occasions and which crowds they suit is at the top of that
file. Would-you-rather items take a sixth entry for occasions.

Audiences: `{ t: "text", a: ["friends", "family"] }` shows the prompt only to those groups (`friends`, `family`, `strangers`,
`colleagues`, `kids`); add `d: 1` to mark it as Deep talk. Prompts written for a specific crowd live in `data/audience.js`.
Would-you-rather items are `[optionA, optionB, minAge, audiences, deep]`.

## Adding a game

Create `js/games/yourgame.js`, `A.games.push({ id, name, emoji, tagline, min, max, mins, tags, energy, rules, start })`
(copy `wyr.js` as a template), add `<script>` tags in `index.html`, and add the file to `sw.js`.
`energy` 1 = warm-up, 2 = main event, 3 = wildcard.

## Analytics & privacy

Several privacy-light, optional systems exist, and none of them blocks gameplay:

1. **Supabase game events (`js/stats.js`)** — anonymous rows saying which game was opened / started / ended,
   the language, seconds played and whether the run reached a results screen. No visitor, account or device id,
   no names, no prompts. Events queue offline (`aataa.statq`) and retry with the same UUID so retries never double-count.
   The table is insert-only for browsers (RLS); setup and the schema are in [`supabase/SETUP.md`](supabase/SETUP.md).
2. **Cloudflare Web Analytics** — the standard cookieless beacon in `index.html` (token is public by design),
   for page-level traffic. It is separate from the game-event data.

3. **Optional accounts & cloud backup (`js/backend/`):** guests keep the full local-first experience. Email/password
   sign-up (confirmation can be off) creates a profile; the account screen edits display name, username, emoji avatar
   and bio, exports all local data as JSON, and can permanently delete the account via a secured RPC. Signed-in crews
   can back up their `aataa.*` data as one versioned bundle in `cloud_data`, with a first-login **merge / this phone /
   cloud** choice, change-based sync, reconnect retry and a last-sync timestamp. All user tables use strict RLS
   (`user_id = auth.uid()`); analytics tables are insert-only from the browser and readable only by the
   `admin_users` allowlist. Schema and policies live in `supabase/migrations/002_*.sql`.

4. **Analytics v2, presence and the admin dashboard (`js/backend/analytics.js`, `presence.js`, `dashboard.js`, `admin/`):**
   a full event taxonomy (visitor/session, page views, language, auth, game opened/started/paused/resumed/completed/
   abandoned/restarted/exited, invite created/shared, player joined/left, group sessions) is queued offline and sent to
   `analytics_events` + `game_sessions` with active-vs-paused time and the real participant count. Presence uses
   per-tab heartbeat rows (`presence_sessions`) with a shared visitor id, 90-second expiry and reconnect/visibility
   handling. Signed-in players get a personal **Dashboard** (games, time, favourite, 14-day chart, recent activity,
   server-validated achievements via `check_achievements()`). Operators get a protected **`/admin/`** page with KPIs,
   live visitors/games, game performance, DAU/WAU/MAU/returning engagement, a filterable event report with CSV export
   and a live feed. Every admin read is RLS-gated by the `admin_users` allowlist; the admin page contains no secrets.
   Schema, RLS, views and RPCs are in `supabase/migrations/002_*.sql` and `003_*.sql`.
