# UPL 2026/27 season data

These files are what `pnpm db:import-upl` loads. Edit them in Excel, Google Sheets or VS Code, save as CSV, then run the import again.

| File | What it holds |
| --- | --- |
| `clubs.csv` | The 18 clubs. `code` is the 3-letter short name used everywhere in the app. |
| `fixtures.csv` | Every published match. `status` is `played` (with both scores), `scheduled` or `postponed`. Dates and kick-off times are East Africa Time. |
| `players.csv` | Real squads. Empty for now. The official site lists the 2026/27 players at upl.co.ug (Statistics, 2026/2027 Players) but only shows each player's club on his own page. Run `pnpm fetch-upl-squads` on your computer to fill this file from those public pages (about 10 minutes), check it, then re-import. Any club with no rows here gets 18 placeholder players named like "NEC Keeper 1", so the fantasy game still works. Add rows (`club` is the club code, `position` is GK, DEF, MID or FWD) and re-import to replace them. `price` is optional, in millions (for example `6.5`); without it the price comes from the player's goals, assists and appearances. The stat columns (`goals`, `assists`, `yellow_cards`, `red_cards`, `appearances`, `own_goals`) are this season's totals so far. |
| `set-pieces.csv` | Provisional set-piece takers, players named taking one in 2026/27 match reports first, then one midfielder per club picked on goals plus assists. They are not confirmed takers, and the app labels them Provisional. Separate several names with `\|`, first choice first. Saving a club in Data Ops > Fantasy replaces its row for good. |
| `sources.json` | Where every value came from, disagreements between sources, and what is missing. |

## Automatic updates

The running server checks upl.co.ug every 20 minutes (and soon after it starts) for new fixtures, changed kick-off times, results and match sheets, so these files do not need editing during the season. They are the starting point for a new database and a backup if the site cannot be reached. Switch the automatic update off, or run it at once, in Data Ops > Fixtures. The two matches of 8 December are listed as `scheduled` here because their line-ups and events come from `match-reports.json`.

A match sheet with nothing missing is published straight away. One with gaps (for example a goal without a scorer) is left as Completed, with a note of what is missing, for an admin to finish and publish.

## By hand

To add a new result: change the match's `status` to `played`, fill in `home_goals` and `away_goals`, and run `pnpm db:import-upl`.

Everything imported from here is marked **Imported** in the app, except placeholder players, which are marked **Sample**.
