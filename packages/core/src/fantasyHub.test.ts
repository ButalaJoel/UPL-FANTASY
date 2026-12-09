import { describe, expect, it } from 'vitest';
import { bestXI, fixtureDifficulty } from './fantasyHub.js';
import type { Position } from './football.js';

const p = (id: string, position: Position, points: number) => ({ id, position, points });
const FORMATIONS = ['3-4-3', '3-5-2', '4-3-3', '4-4-2', '4-5-1', '5-3-2', '5-4-1'];

describe('bestXI', () => {
  it('picks the formation that scores most', () => {
    const players = [
      p('g1', 'GK', 6), p('g2', 'GK', 2),
      ...[9, 8, 7, 1, 1].map((n, i) => p(`d${i}`, 'DEF', n)),
      ...[5, 5, 4, 4, 3].map((n, i) => p(`m${i}`, 'MID', n)),
      ...[12, 10, 9].map((n, i) => p(`f${i}`, 'FWD', n)),
    ];
    const xi = bestXI(players, FORMATIONS)!;
    expect(xi.formation).toBe('3-4-3');
    expect(xi.players).toHaveLength(11);
    expect(xi.total).toBe(6 + 9 + 8 + 7 + 5 + 5 + 4 + 4 + 12 + 10 + 9);
  });

  it('returns null when no formation can be filled', () => {
    expect(bestXI([p('g', 'GK', 3), p('d', 'DEF', 2)], FORMATIONS)).toBeNull();
  });
});

describe('fixtureDifficulty', () => {
  it('rates the leaders hardest and the bottom club easiest', () => {
    expect(fixtureDifficulty(1, 16, false)).toBe(5);
    expect(fixtureDifficulty(16, 16, true)).toBe(1);
  });
  it('makes away games no easier than home games', () => {
    for (let r = 1; r <= 16; r++) expect(fixtureDifficulty(r, 16, false)).toBeGreaterThanOrEqual(fixtureDifficulty(r, 16, true));
  });
});
