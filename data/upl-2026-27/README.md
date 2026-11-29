# UPL 2026/27 season data

These files are what `pnpm db:import-upl` loads. Edit them in Excel, Google Sheets or VS Code, save as CSV, then run the import again.

| File | What it holds |
| --- | --- |
| `clubs.csv` | The 18 clubs. `code` is the 3-letter short name used everywhere in the app. |
| `fixtures.csv` | Every published match. `status` is `played` (with both scores), `scheduled` or `postponed`. Dates and kick-off times are East Africa Time. |
| `players.csv` | Real squads. Empty for now: no public squad list was found. Any club with no rows here gets 18 placeholder players named like "NEC Keeper 1", so the fantasy game still works. Add rows (`club` is the club code, `position` is GK, DEF, MID or FWD) and re-import to replace them. `price` is optional, in millions (for example `6.5`). |
| `sources.json` | Where every value came from, disagreements between sources, and what is missing. |

To add a new result: change the match's `status` to `played`, fill in `home_goals` and `away_goals`, and run `pnpm db:import-upl`.

Everything imported from here is marked **Imported** in the app, except placeholder players, which are marked **Sample**.
