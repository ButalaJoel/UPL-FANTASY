import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCsv } from '../prisma/upl.js';

const dir = join(__dirname, '../../../data/upl-2026-27');
const csv = (f: string) => parseCsv(readFileSync(join(dir, f), 'utf8'));

describe('UPL season data files', () => {
  it('reads quoted fields, escaped quotes and CRLF line endings', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n')).toEqual([{ a: 'x, y', b: 'say "hi"' }]);
  });

  it('every fixture names known clubs and every played match has a score', () => {
    const clubs = csv('clubs.csv');
    const names = new Set(clubs.flatMap((c) => [c.code, c.name, c.also_known_as].filter(Boolean).map((s) => s.toLowerCase())));
    for (const f of csv('fixtures.csv')) {
      expect(names.has(f.home.toLowerCase()), f.home).toBe(true);
      expect(names.has(f.away.toLowerCase()), f.away).toBe(true);
      if (f.status === 'played') expect(f.home_goals !== '' && f.away_goals !== '').toBe(true);
    }
  });

  it('results to 28 Nov add up to the table published then (NEC FC top on 29 points)', () => {
    const pts = new Map<string, number>();
    for (const f of csv('fixtures.csv').filter((x) => x.status === 'played' && x.date <= '2026-11-28')) {
      const [h, a] = [Number(f.home_goals), Number(f.away_goals)];
      pts.set(f.home, (pts.get(f.home) ?? 0) + (h > a ? 3 : h === a ? 1 : 0));
      pts.set(f.away, (pts.get(f.away) ?? 0) + (a > h ? 3 : h === a ? 1 : 0));
    }
    const table = [...pts].sort((x, y) => y[1] - x[1]);
    expect(table[0]).toEqual(['NEC FC', 29]);
    expect(pts.get('Kataka FC')).toBe(4);
  });

  it('results to 23 Dec add up to the official table (BUL FC top on 38 points)', () => {
    const table = new Map<string, { p: number; gd: number; pts: number }>();
    const add = (club: string, f: number, a: number) => {
      const t = table.get(club) ?? { p: 0, gd: 0, pts: 0 };
      table.set(club, { p: t.p + 1, gd: t.gd + f - a, pts: t.pts + (f > a ? 3 : f === a ? 1 : 0) });
    };
    // The two 8 Dec matches are in match-reports.json, not here: SC Villa 1-0 NEC, Kigezi 2-2 Ntugasaze.
    const played = csv('fixtures.csv').filter((f) => f.status === 'played' && f.date <= '2026-12-23').map((f) => [f.home, f.away, Number(f.home_goals), Number(f.away_goals)] as const);
    for (const [h, a, hg, ag] of [...played, ['SC Villa', 'NEC FC', 1, 0], ['Kigezi Homeboyz FC', 'Ntugasaze FC', 2, 2]] as const) add(h, hg, ag), add(a, ag, hg);
    expect(table.get('BUL FC')).toEqual({ p: 17, gd: 15, pts: 38 });
    expect(table.get('NEC FC')).toEqual({ p: 16, gd: 15, pts: 33 });
    expect(table.get('Vipers SC')).toEqual({ p: 16, gd: 16, pts: 26 });
    expect(table.get('Kataka FC')).toEqual({ p: 17, gd: -19, pts: 8 });
  });
});
