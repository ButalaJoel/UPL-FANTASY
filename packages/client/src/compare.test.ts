import { describe, expect, it } from 'vitest';
import { comparePath, comparePlayers } from './compare';
import type { PlayerResponse } from './types';

const side = (position: string, price: number, stats: Record<string, number>, seasonStats: unknown = null) =>
  ({ player: { position, price, seasonStats }, stats: { totalPoints: 0, form: 0, goals: 0, assists: 0, appearances: 0, minutes: 0, yellowCards: 0, redCards: 0, cleanSheets: 0, saves: 0, shotsOnTarget: 0, selectedByPct: 0, ...stats }, history: [], upcoming: [] }) as unknown as PlayerResponse;
const find = (c: ReturnType<typeof comparePlayers>, key: string) => c.sections.flatMap((s) => s.rows).find((r) => r.key === key);

describe('comparePlayers', () => {
  it('marks who leads each row: more points and goals, but a lower price and fewer cards', () => {
    const c = comparePlayers(side('MID', 80, { totalPoints: 40, appearances: 5, yellowCards: 2, selectedByPct: 9 }), side('FWD', 100, { totalPoints: 45, appearances: 9 }));
    expect(find(c, 'points')?.better).toBe('b');
    expect(find(c, 'price')?.better).toBe('a');
    expect(find(c, 'yellow')?.better).toBe('b');
    expect(find(c, 'perMatch')).toMatchObject({ a: '8', b: '5', better: 'a' });
    expect(find(c, 'goals')?.better).toBeNull();
    expect(find(c, 'selected')?.better).toBeNull();
    expect(c.lead).toEqual({ a: 3, b: 3 });
  });

  it('shows only the rows that matter for the positions, and whole-season stats only when both have them', () => {
    const season = { goals: 1, assists: 0, yellowCards: 0, redCards: 0, appearances: 3 };
    const forwards = comparePlayers(side('FWD', 80, {}, season), side('FWD', 80, {}));
    expect(find(forwards, 'cs')).toBeUndefined();
    expect(forwards.sections).toHaveLength(2);
    expect(find(comparePlayers(side('GK', 50, {}, season), side('DEF', 50, {}, season)), 'saves')).toBeDefined();
  });

  it('builds links with one or two players', () => {
    expect(comparePath()).toBe('/compare');
    expect(comparePath('x')).toBe('/compare?a=x');
    expect(comparePath('x', 'y')).toBe('/compare?a=x&b=y');
  });
});
