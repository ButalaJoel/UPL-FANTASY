/** Compare two players side by side: the rows, who leads each one, and recent points. Shared by web and mobile. */
import { price } from './format';
import type { PlayerResponse } from './types';

export interface CompareRow {
  key: string;
  label: string;
  a: string;
  b: string;
  /** Who leads this row; null when level or when the row has no better side. */
  better: 'a' | 'b' | null;
}
export interface CompareSection {
  title: string;
  note?: string;
  rows: CompareRow[];
}
export interface PlayerComparison {
  sections: CompareSection[];
  /** Rows each player leads. */
  lead: { a: number; b: number };
}

type Side = PlayerResponse;
type Better = 'high' | 'low' | 'none';
const round1 = (n: number) => Math.round(n * 10) / 10;

function row(key: string, label: string, a: number, b: number, better: Better = 'high', show: (n: number) => string = String): CompareRow {
  const lead = better === 'none' || a === b ? null : a > b === (better === 'high') ? 'a' : 'b';
  return { key, label, a: show(a), b: show(b), better: lead };
}

const perMatch = (p: Side) => (p.stats.appearances ? round1(p.stats.totalPoints / p.stats.appearances) : 0);
const perMillion = (p: Side) => (p.player.price ? round1(p.stats.totalPoints / (p.player.price / 10)) : 0);

export function comparePlayers(a: Side, b: Side): PlayerComparison {
  const positions = new Set([a.player.position, b.player.position]);
  const keeper = positions.has('GK');
  const back = keeper || positions.has('DEF');
  const s = (get: (p: Side) => number): [number, number] => [get(a), get(b)];
  const sections: CompareSection[] = [
    {
      title: 'Fantasy',
      rows: [
        row('points', 'Total points', ...s((p) => p.stats.totalPoints)),
        row('form', 'Form (last 3)', ...s((p) => p.stats.form)),
        row('perMatch', 'Points per match', ...s(perMatch)),
        row('perMillion', 'Points per 1.0m', ...s(perMillion)),
        row('price', 'Price', ...s((p) => p.player.price), 'low', price),
        row('selected', 'Selected by', ...s((p) => p.stats.selectedByPct), 'none', (n) => `${n}%`),
      ],
    },
    {
      title: 'Matches we tracked',
      rows: [
        row('apps', 'Appearances', ...s((p) => p.stats.appearances)),
        row('minutes', 'Minutes', ...s((p) => p.stats.minutes)),
        row('goals', 'Goals', ...s((p) => p.stats.goals)),
        row('assists', 'Assists', ...s((p) => p.stats.assists)),
        row('sot', 'Shots on target', ...s((p) => p.stats.shotsOnTarget)),
        ...(back ? [row('cs', 'Clean sheets', ...s((p) => p.stats.cleanSheets))] : []),
        ...(keeper ? [row('saves', 'Saves', ...s((p) => p.stats.saves))] : []),
        row('yellow', 'Yellow cards', ...s((p) => p.stats.yellowCards), 'low'),
        row('red', 'Red cards', ...s((p) => p.stats.redCards), 'low'),
      ],
    },
  ];
  const sa = a.player.seasonStats;
  const sb = b.player.seasonStats;
  if (sa && sb)
    sections.push({
      title: 'Whole season',
      note: 'From the official UPL website, including matches before we started tracking.',
      rows: [
        row('s-apps', 'Appearances', sa.appearances, sb.appearances),
        row('s-goals', 'Goals', sa.goals, sb.goals),
        row('s-assists', 'Assists', sa.assists, sb.assists),
        row('s-yellow', 'Yellow cards', sa.yellowCards, sb.yellowCards, 'low'),
        row('s-red', 'Red cards', sa.redCards, sb.redCards, 'low'),
      ],
    });
  const all = sections.flatMap((x) => x.rows);
  return { sections, lead: { a: all.filter((r) => r.better === 'a').length, b: all.filter((r) => r.better === 'b').length } };
}

/** A player's last matches, newest first: "KCC (H)", points and whether they played. */
export const recentMatches = (p: Side, n = 5) =>
  p.history.slice(0, n).map((h) => {
    const home = h.fixture.homeClubId === p.player.clubId;
    return { fixtureId: h.fixtureId, gameweek: h.fixture.gameweek?.number ?? null, opponent: `${home ? h.fixture.awayClub.shortName : h.fixture.homeClub.shortName} (${home ? 'H' : 'A'})`, points: h.provisionalPoints, played: h.minutes > 0 };
  });

export const comparePath = (a?: string, b?: string) => {
  const q = [a && `a=${a}`, b && `b=${b}`].filter(Boolean).join('&');
  return `/compare${q ? `?${q}` : ''}`;
};
