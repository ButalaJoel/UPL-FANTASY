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
});
