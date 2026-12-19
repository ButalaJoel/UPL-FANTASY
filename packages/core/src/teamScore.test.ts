import { describe, expect, it } from 'vitest';
import { DEFAULT_GAME_RULES } from './rules.js';
import type { LineupPick } from './squad.js';
import { computeTeamGameweek, type PlayerGameweekResult } from './teamScore.js';

const positions = ['GK', 'DEF', 'DEF', 'DEF', 'DEF', 'MID', 'MID', 'MID', 'MID', 'FWD', 'FWD', 'GK', 'DEF', 'MID', 'FWD'] as const;
const picks: LineupPick[] = positions.map((position, i) => ({ playerId: `p${i + 1}`, position, slot: i + 1, isCaptain: i === 9, isViceCaptain: i === 5 }));
const results = new Map<string, PlayerGameweekResult>(picks.map((p) => [p.playerId, { playerId: p.playerId, points: 2, minutes: 90, hasFixture: true, allFinished: true }]));
results.set('p10', { playerId: 'p10', points: 10, minutes: 90, hasFixture: true, allFinished: true });

describe('chips', () => {
  it('scores the XI with a double captain by default', () => {
    const s = computeTeamGameweek(picks, results, DEFAULT_GAME_RULES);
    expect(s.points).toBe(10 * 2 + 10 * 2);
    expect(s.lines.filter((l) => l.counted)).toHaveLength(11);
  });
  it('Triple Captain triples the captain', () => {
    const s = computeTeamGameweek(picks, results, DEFAULT_GAME_RULES, { chip: 'TRIPLE_CAPTAIN' });
    expect(s.points).toBe(10 * 3 + 10 * 2);
    expect(s.chip).toBe('TRIPLE_CAPTAIN');
  });
  it('Bench Boost counts all 15 players and makes no substitutions', () => {
    const dnp = new Map(results);
    dnp.set('p2', { playerId: 'p2', points: 0, minutes: 0, hasFixture: true, allFinished: true });
    const s = computeTeamGameweek(picks, dnp, DEFAULT_GAME_RULES, { chip: 'BENCH_BOOST' });
    expect(s.lines.filter((l) => l.counted)).toHaveLength(15);
    expect(s.autoSubs).toHaveLength(0);
    expect(s.points).toBe(10 * 2 + 13 * 2);
  });
});
