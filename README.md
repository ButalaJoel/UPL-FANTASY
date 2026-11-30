# UPL Fantasy

UPL Fantasy is fantasy football for the Uganda Premier League, built on its own live match data. It has two apps that share one backend and one database:

- **Fantasy app** (`/`): squads, transfers, captains, live points, leagues, head-to-head, cups and match centre.
- **Mobile app** (`apps/mobile`): the fantasy app for Android and iPhone, built with Expo.
- **Data Ops app** (`/ops`): fixtures, line-ups, live event logging by match analysts, two-analyst verification, corrections, publishing, scoring rules, audit and export.

> An independent, non-commercial school project, not affiliated with or endorsed by the Uganda Premier League or FUFA. No league, club or FPL logos or artwork are used: club crests are drawn from colours and short names.
>
> **Data:** the 18 clubs, the 102 results so far (28 Aug to 28 Nov 2026) and the 47 published fixtures to 30 Dec 2026 are the real 2026/27 season, copied by hand from public websites into [`data/upl-2026-27`](data/upl-2026-27). Each file says where it came from. No public squad lists exist yet, so every club has **placeholder players** named like "NEC Keeper 1" until real squads are added. Fantasy starts at Gameweek 13 (deadline Tuesday 1 December, 14:30 EAT).

---

## Run it in VS Code (Windows, macOS or Linux)

You need two things installed first:

1. **Node.js 20 or newer**: https://nodejs.org (the LTS version is fine).
2. **Docker Desktop**: https://www.docker.com/products/docker-desktop. Open it and wait until it says it is running. It runs the PostgreSQL database for you.

Then:

1. In VS Code choose **File → Open Folder…** and open this repository.
2. Press **Ctrl+Shift+B** (macOS: **Cmd+Shift+B**). This runs the task **"UPL Fantasy: Setup and run (first time)"**.
   You can also run `node scripts/setup.mjs` in the VS Code terminal, or double-click `setup.cmd` on Windows (`./setup.sh` on macOS/Linux).
3. When the terminal shows `Local: http://localhost:5173`, open http://localhost:5173.

The setup script does everything in order: checks Node, installs pnpm if it is missing, installs dependencies, creates `apps/api/.env`, starts PostgreSQL in Docker, creates the tables, loads the UPL season, and starts both apps. It is safe to run again; it never wipes existing data unless you ask it to.

| What you want | How |
| --- | --- |
| Start the apps again later | Task **UPL Fantasy: Run apps**, or `pnpm dev` |
| Debug the API with breakpoints | Run and Debug panel → **UPL Fantasy: API + Web** |
| Reload the UPL season (after editing the CSV files) | Task **UPL Fantasy: Reload UPL season data**, or `pnpm db:import-upl` |
| Use the old fictional season instead | Task **UPL Fantasy: Load the fictional sample season instead**, or `pnpm db:reset:sample` |
| Run all tests | **Ctrl+Shift+P → Tasks: Run Test Task**, or `pnpm test` |

Already running PostgreSQL yourself? Put its address in `DATABASE_URL` in `apps/api/.env` and the Docker step is skipped.

### Run the mobile app on your phone

1. Install **Expo Go** from the Play Store or App Store.
2. **Log in to Expo on both the computer and the phone, with the same free Expo account.** On the phone, open Expo Go and sign in. On the computer, run `npx expo login` in the VS Code terminal (or press `?` in the Expo terminal and choose to log in). Make an account at https://expo.dev/signup if you don't have one. Without this, the iPhone may not find or open the project.
3. Make sure the API is running (the setup script starts it, or run the task **UPL Fantasy: Run apps**).
4. In VS Code run the task **UPL Fantasy: Run mobile app (Expo Go)**, or `pnpm dev:mobile` in a second terminal.
5. Scan the QR code with Expo Go (Android) or the Camera app (iPhone). Your phone and computer must be on the same Wi-Fi.

The app finds the API on your computer automatically. If it can't connect, open **Me → Server** in the app and type your computer's Wi-Fi address, for example `http://192.168.1.20:4000`. On Windows, allow Node.js through the firewall on private networks when Windows asks. The task **UPL Fantasy: Run everything (API + web + mobile)** starts all three at once.

### Demo accounts

Every account uses the password **`uplfantasy123`**. The login page also has a one-click picker. (If you used the older build, the accounts ending in `@kiwanja.test` are gone after you reload the data.)

| Email | Role |
| --- | --- |
| `fan@uplfantasy.test` | Fantasy manager with a team ("Demo Fan XI") |
| `admin@uplfantasy.test` | Super admin |
| `competition@uplfantasy.test` | Competition admin |
| `supervisor@uplfantasy.test` | Match supervisor (resolves disputes, publishes) |
| `analyst.a@uplfantasy.test` | Match analyst A (records events) |
| `analyst.b@uplfantasy.test` | Match analyst B (verifies A's events) |
| `manager1…40@uplfantasy.test` | 40 more fantasy managers so leagues look real |

Gameweeks 1 to 12 hold the real results so far. They are locked and give no fantasy points, because only scores were published (no scorers or line-ups). Gameweek 13 is the first fantasy gameweek, and both analysts are assigned to all of its matches. Each gameweek is a calendar week (Monday to Sunday); a club with two matches in a week has a double gameweek.

---

## Update the season data

The season lives in four files in [`data/upl-2026-27`](data/upl-2026-27) that you can open in Excel or VS Code. Its [README](data/upl-2026-27/README.md) explains every column.

1. Real squads: run `pnpm fetch-upl-squads` once on your computer. It reads the public 2026/2027 Players pages of upl.co.ug slowly (about 10 minutes) and writes `players.csv`. Open the file and check it.
1. Edit the files. For a new result, set the match's `status` to `played` and fill in both scores. Add new fixtures as new rows. Add real players to `players.csv` and that club's placeholders disappear.
2. In VS Code run the task **UPL Fantasy: Reload UPL season data**, or in the terminal:

   ```
   pnpm db:import-upl
   ```

This wipes the database and loads everything again, including the demo accounts. Fantasy teams created in the app are lost, so do it before people start playing. Once the season is running, enter results live through Data Ops instead.

Imported clubs and fixtures are marked **Imported**, placeholder players **Sample**, and analyst-entered events **Manual**, so they are never mixed up. The sources, and six results where two websites disagreed, are listed in [`sources.json`](data/upl-2026-27/sources.json).

---

## Try the live-goal demo (brief section 15)

Use two browser windows (one normal and one private) so you can be two people at once.

1. **Admin** (`admin@uplfantasy.test`): Data Ops → Fixtures → open a Gameweek 13 match. The line-ups can be edited there and both analysts are already assigned.
2. **Analyst A** (`analyst.a@`): Live Matches → open the match → **Kick-off**. Gameweek 13 goes live and every fantasy line-up is frozen.
3. Tap **Goal**, pick the scorer, then pick the assister. The event shows *Pending*.
4. **Fan** window (`fan@`): My Team and Match Centre update within a second. The goal shows as provisional points.
5. **Analyst B** (`analyst.b@`): Verification → **Confirm**. Points become confirmed (✓) everywhere.
6. Analyst A cannot verify their own event; the server refuses it.
7. **Admin**: the event's history shows who recorded it, who verified it and every correction.

Repeat this with assist, yellow and red cards, substitutions, saves (every 3 saves = 1 point) and shots on target. Clean sheets appear at full time. To test a correction, Analyst B taps **Dispute** and the supervisor corrects the scorer: points move between players automatically. To test duplicate prevention, log the same goal twice: the console flags the second one as a possible duplicate and only saves it if the analyst chooses to.

The whole scenario runs automatically as a test on the fictional season: `apps/api/test/liveGoal.e2e.test.ts`.

---

## How it fits together

```
packages/core    Shared rules: scoring engine, stat derivation, squad rules, auto-subs,
                 H2H and cups, permissions, validation schemas. Used by the API and both apps.
packages/client  Shared by web and mobile: API types and client, React Query hooks, live
                 updates, formatting, and all team-editing logic (pick team, squad builder,
                 transfers). Fix or improve it once and both apps get it.
apps/api         Express + Prisma (PostgreSQL) + Socket.IO
apps/web         React + Vite + Tailwind (fantasy app and Data Ops, split by route)
apps/mobile      Expo (React Native) + Expo Router: the fantasy app for phones
```

**Match events are kept separate from fantasy points.** Analysts write `match_events`, which are the source of truth. Everything after that is derived and can be rebuilt at any time:

```
match_events ──► player_match_statistics ──► fantasy_points ──► fantasy_gameweek_scores ──► team totals / leaderboards
 (analysts)        (provisional + confirmed)   (with a line-by-line explanation)
```

- **Provisional** points count pending events, so fans see a goal straight away. **Confirmed** points only count events a second analyst has verified.
- A correction, dispute or scoring-rule change recalculates the affected match and gameweek. Nothing is edited by hand.
- Every fantasy point has an explanation ("Goal (midfielder) ×1 = +5").
- Scoring rules, squad rules, formations, transfer costs and price changes are all editable in Data Ops → Fantasy Management. Experimental stats (shots on target, key passes, tackles and so on) can be switched on or off.

**Live collection** is built for a tablet at the stadium. Each event takes one or two taps. Events are saved to the device first (IndexedDB) and synced, each with its own ID, so a dropped connection never creates duplicates and device timestamps are kept. Near-identical events are flagged as possible duplicates. Edits use version numbers, so two devices cannot overwrite each other.

**Roles:** super admin, competition admin, match supervisor, match analyst and fantasy user. Every `/api/ops` route checks permissions on the server. Analysts can only log matches they are assigned to.

**Data origin:** clubs, players, fixtures and events carry an origin (`SAMPLE`, `MANUAL`, `IMPORTED`, `DEVICE` or `VIDEO`) and the app labels them. Data sources are listed in Data Ops → Settings with their attribution. Nothing is scraped automatically, and no FUFA or league API is assumed to exist: the season files were typed up by hand from public pages for testing.

### Hardware and other machine data (future)

The software is ready to accept tracker or video-analytics data without changes to fantasy scoring. Create a data source in Data Ops → Settings, generate an API key, then:

```http
POST /api/ingest/metrics
x-api-key: <key>
Content-Type: application/json

{ "fixtureId": "…", "samples": [ { "playerId": "…", "metric": "DISTANCE_M", "value": 10342, "confidence": 0.9 } ] }
```

Metrics are stored per source in `player_metrics`, separate from analyst events.

---

## Commands

| Command | What it does |
| --- | --- |
| `pnpm setup` | Same as `node scripts/setup.mjs` |
| `pnpm dev` | API on :4000 and web on :5173, with hot reload |
| `pnpm test` | Unit tests (core and web) plus the API end-to-end tests. Needs the database running; it uses a separate `kiwanja_test` database and the fictional season |
| `pnpm typecheck` | TypeScript across all packages |
| `pnpm db:import-upl` | Wipe the database and load the UPL season from `data/upl-2026-27` |
| `pnpm db:reset:sample` | Wipe the database and load the fictional sample season |
| `pnpm db:up` / `db:migrate` / `db:seed` | Database helpers |

To rename the app, change `packages/client/src/brand.ts` (every screen on web and mobile), `"name"` in `apps/mobile/app.json` and the `<title>` in `apps/web/index.html`.

## Not built yet

- App store builds of the mobile app (`eas build`). It runs in Expo Go today.
- Push notifications when the app is closed. Live alerts work while it is open.
- The Data Ops analyst console on mobile. It works in a tablet browser.
- Email delivery for password resets. In development the reset link is shown on screen.
- Real squads and player data. The clubs, results and fixtures are real; players are placeholders until squads are published or permission is given.
- Tracker hardware. The ingest API above is ready for it.

## Online version (Render) and installable phone app (EAS)

- **Server:** one Render web service runs the API and also serves the built web app, so the
  website and the API share one address (`https://upl-fantasy.onrender.com`). Postgres is a
  Render database.
  - Build: `npm install -g pnpm@10.28.0 && pnpm install --frozen-lockfile --prod=false --filter @kiwanja/api... --filter @kiwanja/web... && pnpm --filter @kiwanja/api db:generate && pnpm --filter @kiwanja/web build`
  - Start: `pnpm --filter @kiwanja/api db:migrate && pnpm --filter @kiwanja/api db:seed && pnpm --filter @kiwanja/api start`
    (the seed only runs on an empty database)
  - Env: `DATABASE_URL`, `JWT_SECRET` (32+ random characters), `NODE_ENV=production`,
    `NODE_VERSION=22`, `DEMO_PASSWORD` (replaces the public demo password online).
- **Phone app:** `apps/mobile/eas.json` bakes the online address into the app.
  `preview` builds an Android APK anyone can install from a link; `production` is for the
  Play Store and TestFlight. From `apps/mobile`: `npx eas-cli@latest build -p android --profile preview`.
