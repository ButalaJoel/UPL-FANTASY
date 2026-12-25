import { describe, expect, it } from 'vitest';
import { cupBracket, cupRun, myCupLine } from './cup';
import type { CupFixtureRow, CupResponse } from './types';

const tie = (round: number, a: string | null, b: string | null, winnerId: string | null, more: Partial<CupFixtureRow> = {}): CupFixtureRow => ({
  id: `${round}${a}${b}`, round, roundName: '', gameweekNumber: 4 + round, teamAId: a, teamBId: b, seedA: 1, seedB: 2, liveA: 50, liveB: b ? 40 : null, winnerId, gameweekStatus: winnerId ? 'LOCKED' : 'UPCOMING', ...more,
});
const cup = (fixtures: CupFixtureRow[], myTeamId: string | null, winnerTeamId: string | null = null): CupResponse => ({
  cup: { id: 'c', name: 'Cup', status: 'RUNNING', method: 'SEEDED', startGameweek: 5, winnerTeamId, league: null },
  teams: Object.fromEntries(['a', 'b', 'c'].map((id) => [id, { name: `Team ${id}`, user: { displayName: id } }])),
  fixtures,
  myTeamId,
});
const round1 = [tie(1, 'a', null, null), tie(1, 'b', 'c', null)];

describe('cups', () => {
  it('shows rounds that are not drawn yet, up to the final', () => {
    const rounds = cupBracket(cup(round1, 'a'));
    expect(rounds.map((r) => [r.name, r.gameweekNumber, r.drawn, r.ties.length])).toEqual([['Semi-finals', 5, true, 2], ['Final', 6, false, 1]]);
    expect(rounds[0].ties[0].sides[1].name).toBe('Bye');
    // No scores before the gameweek starts.
    expect(rounds[0].ties[1].sides[0].score).toBeNull();
  });
  it('follows my run', () => {
    const state = (f: CupFixtureRow[], me: string | null, w?: string) => cupRun(cup(f, me, w))?.state;
    expect(state(round1, null)).toBeUndefined();
    expect(state(round1, 'z')).toBe('OUTSIDE');
    expect(state(round1, 'a')).toBe('BYE');
    expect(state(round1, 'b')).toBe('PLAYING');
    const played = [tie(1, 'a', null, 'a'), tie(1, 'b', 'c', 'b')];
    expect(state(played, 'c')).toBe('OUT');
    expect(state(played, 'b')).toBe('THROUGH');
    expect(state([...played, tie(2, 'a', 'b', 'a')], 'a', 'a')).toBe('WINNER');
  });
  it('sums my run up in one line', () => {
    expect(myCupLine({ status: 'RUNNING', tie: { roundName: 'Final', gameweekNumber: 9, rival: 'X', result: null } })).toBe('Final · GW9 v X');
    expect(myCupLine({ status: 'FINISHED', tie: { roundName: 'Final', gameweekNumber: 9, rival: 'X', result: 'WON' } })).toBe('Cup winner');
  });
});
