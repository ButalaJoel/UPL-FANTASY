/** Match centre logic shared by web and mobile: scorers, the running score, line-ups and what surrounds the match. */
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { isFinished, isLive, shortName, STATUS_LABEL } from './format';
import { keyEvents, TEAM_STAT_KEYS } from './match';
import type { Fixture, FormResult, MatchContext, MatchEventRow, MatchPlayer, MatchStateResponse } from './types';

export const useMatchContext = (id: string | undefined) => useQuery({ queryKey: ['match-context', id], queryFn: () => api<MatchContext>(`/matches/${id}/context`), enabled: !!id, staleTime: 300_000 });

type Side = 'HOME' | 'AWAY';
/** The side a goal counts for: an own goal is recorded against the player's own team. */
const goalFor = (e: MatchEventRow): Side | null => (e.code === 'GOAL' ? e.side : e.code === 'OWN_GOAL' ? (e.side === 'HOME' ? 'AWAY' : 'HOME') : null);
const inOrder = (events: MatchEventRow[]) => [...events].sort((a, b) => a.minute - b.minute || a.sequence - b.sequence);

/** "J. Okello 12', 45'" lines under the score, per side, with red cards after the goals. */
export function matchScorers(events: MatchEventRow[]): Record<Side, { key: string; icon: 'goal' | 'red'; text: string }[]> {
  const out: Record<Side, Map<string, { icon: 'goal' | 'red'; name: string; minutes: number[] }>> = { HOME: new Map(), AWAY: new Map() };
  const add = (side: Side, icon: 'goal' | 'red', e: MatchEventRow, suffix = '') => {
    const key = `${icon}:${e.playerId ?? e.id}${suffix}`;
    const row = out[side].get(key) ?? { icon, name: `${shortName(e.player) || 'Goal'}${suffix}`, minutes: [] };
    row.minutes.push(e.minute);
    out[side].set(key, row);
  };
  const sorted = inOrder(events);
  for (const e of sorted) {
    const side = goalFor(e);
    if (side) add(side, 'goal', e, e.code === 'OWN_GOAL' ? ' (OG)' : '');
  }
  for (const e of sorted) if (e.code === 'RED_CARD' && e.side) add(e.side, 'red', e);
  const lines = (m: (typeof out)[Side]) => [...m].map(([key, r]) => ({ key, icon: r.icon, text: `${r.name} ${r.minutes.map((x) => `${x}'`).join(', ')}` }));
  return { HOME: lines(out.HOME), AWAY: lines(out.AWAY) };
}

/** Key events, newest first, each goal carrying the score it made ("2-1"). */
export function matchTimeline(events: MatchEventRow[]): (MatchEventRow & { score?: string })[] {
  let home = 0;
  let away = 0;
  return inOrder(keyEvents(events))
    .map((e) => {
      const side = goalFor(e);
      if (!side) return e;
      if (side === 'HOME') home += 1;
      else away += 1;
      return { ...e, score: `${home}-${away}` };
    })
    .reverse();
}

const RATE_LABEL: Record<string, string> = { shotsOnTarget: 'Shots on target', shotsOffTarget: 'Shots off target', passesCompleted: 'Passes completed', yellowCards: 'Yellow cards', redCards: 'Red cards' };
/** Team stats worth showing: rows where neither side has anything are left out. Empty when the match was not tracked. */
export function matchStatRows(data: MatchStateResponse) {
  if (!data.events.length) return [];
  return TEAM_STAT_KEYS.map((key) => {
    const home = data.teamStats.provisional.HOME?.[key] ?? 0;
    const away = data.teamStats.provisional.AWAY?.[key] ?? 0;
    return { key, label: RATE_LABEL[key] ?? key[0].toUpperCase() + key.slice(1), home, away, homeShare: home + away ? home / (home + away) : 0.5 };
  }).filter((r) => r.home + r.away > 0);
}

export interface LineupPlayer {
  id: string;
  player: MatchPlayer;
  number: number | null;
  goals: number;
  yellow: boolean;
  red: boolean;
  /** Minute the player went off (starters) or came on (substitutes). */
  off: number | null;
  on: number | null;
}
/** One side's eleven and bench with what each player did. `formation` is null until eleven starters are in. */
export function matchLineup(data: MatchStateResponse, side: Side): { starters: LineupPlayer[]; bench: LineupPlayer[]; formation: string | null } {
  const has = (code: string, id: string) => data.events.filter((e) => e.code === code && e.playerId === id);
  const rows = data.squad
    .filter((s) => s.side === side)
    .map((s) => ({
      starter: s.isStarter,
      id: s.playerId,
      player: { ...s.player, position: s.position },
      number: s.shirtNumber ?? s.player.shirtNumber,
      goals: has('GOAL', s.playerId).length,
      yellow: has('YELLOW_CARD', s.playerId).length > 0,
      red: has('RED_CARD', s.playerId).length > 0,
      off: has('SUBSTITUTION', s.playerId)[0]?.minute ?? null,
      on: data.events.find((e) => e.code === 'SUBSTITUTION' && e.secondaryPlayerId === s.playerId)?.minute ?? null,
    }));
  const starters = rows.filter((r) => r.starter);
  const count = (pos: string) => starters.filter((r) => r.player.position === pos).length;
  return { starters, bench: rows.filter((r) => !r.starter), formation: starters.length === 11 ? `${count('DEF')}-${count('MID')}-${count('FWD')}` : null };
}
/** Short marks under a name on the pitch: "⚽⚽ 🟨 ▼63'". */
export const lineupMarks = (p: LineupPlayer) => [p.goals ? '⚽'.repeat(p.goals) : '', p.red ? '🟥' : p.yellow ? '🟨' : '', p.off != null ? `▼${p.off}'` : '', p.on != null ? `▲${p.on}'` : ''].filter(Boolean).join(' ');

export const playerOfTheMatch = (events: MatchEventRow[]) => events.find((e) => e.code === 'MAN_OF_THE_MATCH')?.player ?? null;

/** A finished match seen from one club. */
export const resultFor = (f: Pick<Fixture, 'homeClubId' | 'homeScore' | 'awayScore'>, clubId: string): FormResult => {
  const diff = (f.homeScore - f.awayScore) * (f.homeClubId === clubId ? 1 : -1);
  return diff > 0 ? 'W' : diff < 0 ? 'L' : 'D';
};

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const goalsAndAssists = (p: { goals: number; assists: number }) => `${count(p.goals, 'goal')}, ${count(p.assists, 'assist')}`;
/** "Completed" and "Final" are Data Ops steps; to a fan the match is simply over. */
export const matchStatusLabel = (status: string) => STATUS_LABEL[isFinished(status) ? 'FULL_TIME' : status];

export type MatchTab = 'overview' | 'timeline' | 'lineups' | 'stats' | 'points';
/** Live matches open on the timeline; everything else on the overview. */
export const defaultMatchTab = (status: string): MatchTab => (isLive(status) ? 'timeline' : 'overview');

/** Why a tab is empty, in plain words. */
export const emptyMatchNote = (status: string) =>
  isFinished(status) ? 'Only the final score of this match was published. Our analysts did not track it.' : isLive(status) ? 'Events appear here the moment our analysts log them.' : 'This fills up once the match kicks off.';
