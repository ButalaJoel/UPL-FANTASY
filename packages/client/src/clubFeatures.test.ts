import type { Position } from '@kiwanja/core';
import { describe, expect, it } from 'vitest';
import { mobilePath } from './clubAlerts';
import { defaultMatchTab, matchLineup, matchScorers, matchStatRows, matchTimeline, resultFor } from './matchCentre';
import { shareMatch, shareTargets } from './share';
import { fitFormation, formationOf } from './teamVote';
import type { MatchEventRow, MatchStateResponse } from './types';

const player = (id: string) => ({ id, firstName: 'John', lastName: id, position: 'MID' as Position, shirtNumber: 8, clubId: 'x' });
let seq = 0;
const ev = (code: string, side: 'HOME' | 'AWAY' | null, minute: number, who?: string, second?: string) =>
  ({ id: `e${++seq}`, sequence: seq, code, side, minute, status: 'VERIFIED', playerId: who ?? null, player: who ? player(who) : null, secondaryPlayerId: second ?? null, secondaryPlayer: second ? player(second) : null }) as unknown as MatchEventRow;

const events = [ev('MATCH_START', null, 0), ev('GOAL', 'HOME', 12, 'Okello'), ev('OWN_GOAL', 'HOME', 30, 'Mukasa'), ev('RED_CARD', 'AWAY', 40, 'Ssali'), ev('SUBSTITUTION', 'HOME', 60, 'Okello', 'Kato'), ev('GOAL', 'HOME', 75, 'Kato'), ev('GOAL', 'HOME', 80, 'Kato')];

describe('match centre', () => {
  it('lists scorers under the side the goal counts for', () => {
    const s = matchScorers(events);
    expect(s.HOME.map((x) => x.text)).toEqual(["J. Okello 12'", "J. Kato 75', 80'"]);
    expect(s.AWAY.map((x) => x.text)).toEqual(["J. Mukasa (OG) 30'", "J. Ssali 40'"]);
  });
  it('carries the running score, newest first', () => {
    expect(matchTimeline(events).map((e) => e.score).filter(Boolean)).toEqual(['3-1', '2-1', '1-1', '1-0']);
  });
  it('marks substitutions in the line-ups', () => {
    const squad = [{ playerId: 'Okello', isStarter: true }, { playerId: 'Kato', isStarter: false }].map((s) => ({ ...s, id: s.playerId, side: 'HOME', shirtNumber: 1, position: 'MID', player: player(s.playerId) }));
    const l = matchLineup({ events, squad } as unknown as MatchStateResponse, 'HOME');
    expect(l.formation).toBeNull();
    expect(l.starters[0]).toMatchObject({ goals: 1, off: 60, on: null });
    expect(l.bench[0]).toMatchObject({ goals: 2, off: null, on: 60 });
  });
  it('shows no stats for a match nobody tracked, and only rows with something in them otherwise', () => {
    const stats = { provisional: { HOME: { corners: 3 }, AWAY: { corners: 1, fouls: 0 } }, confirmed: {} };
    expect(matchStatRows({ events: [], teamStats: stats } as unknown as MatchStateResponse)).toEqual([]);
    expect(matchStatRows({ events, teamStats: stats } as unknown as MatchStateResponse)).toMatchObject([{ key: 'corners', homeShare: 0.75 }]);
  });
  it('reads results from either side and opens live matches on the timeline', () => {
    const f = { homeClubId: 'a', homeScore: 2, awayScore: 1 };
    expect([resultFor(f, 'a'), resultFor(f, 'b'), resultFor({ ...f, awayScore: 2 }, 'b')]).toEqual(['W', 'L', 'D']);
    expect([defaultMatchTab('HALF_TIME'), defaultMatchTab('PUBLISHED')]).toEqual(['timeline', 'overview']);
  });
});

describe('Team of the Week picks', () => {
  const pos = (id: string) => ({ g: 'GK', d: 'DEF', m: 'MID', f: 'FWD' })[id[0]] as Position | undefined;
  it('drops only the picks a new formation has no room for', () => {
    const picks = ['g1', 'd1', 'd2', 'd3', 'd4', 'm1', 'm2', 'm3', 'f1', 'f2', 'f3'];
    expect(formationOf(picks, pos)).toBe('4-3-3');
    expect(fitFormation(picks, pos, '3-5-2')).toEqual(['g1', 'd1', 'd2', 'd3', 'm1', 'm2', 'm3', 'f1', 'f2']);
  });
});

describe('links', () => {
  it('maps web links to phone screens and ignores outside links', () => {
    expect(mobilePath('/match/1')).toBe('/match/1');
    expect(mobilePath('/clubs/1')).toBe('/club/1');
    expect(mobilePath('https://example.com')).toBeNull();
    expect(mobilePath(null)).toBeNull();
  });
  it('shares the score once there is one', () => {
    const f = { id: '1', status: 'SCHEDULED', homeScore: 0, awayScore: 0, homeClub: { name: 'KCCA FC' }, awayClub: { name: 'SC Villa' } };
    expect(shareMatch(f).text).toBe('KCCA FC v SC Villa');
    const done = shareMatch({ ...f, status: 'PUBLISHED', homeScore: 2 });
    expect(done.text).toBe('Full-time: KCCA FC 2-0 SC Villa');
    expect(shareTargets(done)[0].href).toContain(encodeURIComponent(done.url));
  });
});
