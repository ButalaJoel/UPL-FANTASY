/** League table maths, shared by the API (table, club pages) and any client that needs it. */

export type FormResult = 'W' | 'D' | 'L';

export interface StandingsMatch {
  id: string;
  homeClubId: string;
  awayClubId: string;
  homeScore: number;
  awayScore: number;
  kickoffAt: Date | string;
}

export interface StandingsRow {
  position: number;
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  /** Last five results, oldest first. */
  form: FormResult[];
}

/**
 * Builds a league table from finished matches: 3 points a win, 1 a draw.
 * Ties are split by goal difference, then goals scored, then the tieBreakName (club name).
 */
export function computeStandings(clubs: { id: string; name: string }[], matches: StandingsMatch[]): StandingsRow[] {
  const rows = new Map<string, Omit<StandingsRow, 'position'> & { name: string; results: { at: number; r: FormResult }[] }>();
  for (const c of clubs) rows.set(c.id, { clubId: c.id, name: c.name, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0, form: [], results: [] });
  for (const m of matches) {
    const home = rows.get(m.homeClubId);
    const away = rows.get(m.awayClubId);
    if (!home || !away) continue;
    const at = new Date(m.kickoffAt).getTime();
    const apply = (row: NonNullable<typeof home>, gf: number, ga: number) => {
      row.played++;
      row.goalsFor += gf;
      row.goalsAgainst += ga;
      const r: FormResult = gf > ga ? 'W' : gf === ga ? 'D' : 'L';
      if (r === 'W') {
        row.won++;
        row.points += 3;
      } else if (r === 'D') {
        row.drawn++;
        row.points += 1;
      } else row.lost++;
      row.results.push({ at, r });
    };
    apply(home, m.homeScore, m.awayScore);
    apply(away, m.awayScore, m.homeScore);
  }
  const list = [...rows.values()].map((r) => ({ ...r, goalDifference: r.goalsFor - r.goalsAgainst, form: r.results.sort((a, b) => a.at - b.at).slice(-5).map((x) => x.r) }));
  list.sort((a, b) => b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor || a.name.localeCompare(b.name));
  return list.map(({ name: _n, results: _r, ...r }, i) => ({ ...r, position: i + 1 }));
}
