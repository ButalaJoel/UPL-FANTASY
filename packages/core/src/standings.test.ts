import { describe, expect, it } from 'vitest';
import { computeStandings } from './standings.js';

const clubs = [
  { id: 'a', name: 'Alpha' },
  { id: 'b', name: 'Bravo' },
  { id: 'c', name: 'Charlie' },
];

describe('computeStandings', () => {
  it('awards 3 for a win and 1 for a draw, and sorts by points then goal difference', () => {
    const t = computeStandings(clubs, [
      { id: '1', homeClubId: 'a', awayClubId: 'b', homeScore: 2, awayScore: 0, kickoffAt: '2026-09-01' },
      { id: '2', homeClubId: 'b', awayClubId: 'c', homeScore: 1, awayScore: 1, kickoffAt: '2026-09-08' },
      { id: '3', homeClubId: 'c', awayClubId: 'a', homeScore: 3, awayScore: 0, kickoffAt: '2026-09-15' },
    ]);
    expect(t.map((r) => [r.clubId, r.points, r.goalDifference])).toEqual([
      ['c', 4, 3],
      ['a', 3, -1],
      ['b', 1, -2],
    ]);
    expect(t[1]!.form).toEqual(['W', 'L']);
    expect(t[0]!.position).toBe(1);
  });

  it('lists clubs that have not played yet and keeps only the last five results', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ id: String(i), homeClubId: 'a', awayClubId: 'b', homeScore: i % 2, awayScore: 0, kickoffAt: new Date(2026, 8, i + 1) }));
    const t = computeStandings(clubs, many);
    expect(t.find((r) => r.clubId === 'c')!.played).toBe(0);
    // Matches 3 to 7 end 0-0, 1-0, 0-0, 1-0, 0-0.
    expect(t.find((r) => r.clubId === 'a')!.form).toEqual(['D', 'W', 'D', 'W', 'D']);
    expect(t.find((r) => r.clubId === 'a')!.played).toBe(7);
  });
});
