/**
 * Logic behind the Fantasy tab, shared by web and mobile: the hub data (gameweek numbers,
 * Team of the Week, trends, prices, fixture difficulty) and the "before the deadline" checklist.
 */
import { formatPrice, type FantasyPrizes, type Position, type SetPieceTakers } from '@kiwanja/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { ClubRef, MyTeamResponse } from './types';

export interface HubPlayer {
  id: string;
  firstName: string;
  lastName: string;
  position: Position;
  price: number;
  status: string;
  club: ClubRef & { id: string; name: string };
}

export interface TickerFixture {
  fixtureId: string;
  gameweek: number | null;
  kickoffAt: string;
  home: boolean;
  opponent: (ClubRef & { id: string }) | null;
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export interface FantasyHub {
  teams: number;
  gameweek: { id: string; number: number; name: string; status: string; average: number; highest: number; managers: number } | null;
  nextGameweek: { id: string; number: number; name: string; deadlineAt: string } | null;
  teamOfTheWeek: { formation: string; total: number; players: { player: HubPlayer; points: number }[] } | null;
  star: { player: HubPlayer; points: number } | null;
  mostCaptained: { player: HubPlayer; pct: number }[];
  mostSelected: { player: HubPlayer; pct: number }[];
  transfersGameweek: { number: number; name: string } | null;
  transfersIn: { player: HubPlayer; count: number }[];
  transfersOut: { player: HubPlayer; count: number }[];
  risers: { player: HubPlayer; oldPrice: number; newPrice: number }[];
  fallers: { player: HubPlayer; oldPrice: number; newPrice: number }[];
  ticker: { club: ClubRef & { id: string; name: string }; position: number; fixtures: TickerFixture[]; ease: number }[];
}

export const useFantasyHub = () => useQuery({ queryKey: ['fantasy', 'hub'], queryFn: () => api<FantasyHub>('/fantasy/hub'), staleTime: 60_000 });

// ---------- Dream Team history ----------

export interface DreamXI {
  formation: string;
  total: number;
  players: { player: HubPlayer; points: number }[];
  star: { player: HubPlayer; points: number };
}
export type DreamWeek = DreamXI & { number: number; name: string; status: string };
export interface DreamTeams {
  season: { id: string; name: string; isCurrent: boolean };
  /** The best eleven on season points. */
  overall: DreamXI | null;
  weeks: DreamWeek[];
  appearances: { player: HubPlayer; times: number; points: number }[];
}

export const useDreamTeams = () => useQuery({ queryKey: ['fantasy', 'dream-team'], queryFn: () => api<DreamTeams>('/fantasy/dream-team'), staleTime: 60_000 });

/** The gameweek on show (the latest by default) and the ones the arrows lead to. */
export function dreamWeek(weeks: DreamWeek[], number: number | null) {
  const found = weeks.findIndex((w) => w.number === number);
  const i = found >= 0 ? found : weeks.length - 1;
  return { week: weeks[i] ?? null, previous: weeks[i - 1]?.number ?? null, next: weeks[i + 1]?.number ?? null };
}

// ---------- Past seasons ----------

export interface MySeason {
  seasonId: string;
  season: string;
  finished: boolean;
  teamName: string;
  points: number;
  rank: number;
  managers: number;
}
export interface PastSeason {
  id: string;
  name: string;
  managers: number;
  podium: { rank: number; teamName: string; manager: { displayName: string; avatarColor: string; avatarUrl: string | null }; points: number }[];
  cups: { id: string; name: string; teamName: string; manager: string }[];
  dreamTeam: DreamXI | null;
}
export interface PastSeasons {
  /** The season being played now, if any. */
  current: string | null;
  mine: MySeason[];
  seasons: PastSeason[];
}

export const usePastSeasons = () => useQuery({ queryKey: ['fantasy', 'seasons'], queryFn: () => api<PastSeasons>('/fantasy/seasons'), staleTime: 60_000 });

/** Shown until a first season has finished. */
export const noPastSeasons = (current: string | null) =>
  current ? `${current} is our first season. When it ends, its champions, cup winner and Dream Team are kept here.` : 'When a season ends, its champions, cup winner and Dream Team are kept here.';

/** Fixture difficulty colours, 1 (easy, green) to 5 (hard, deep red), with readable text on each. */
export const DIFFICULTY_COLORS: Record<number, { bg: string; fg: string; label: string }> = {
  1: { bg: '#0A6E36', fg: '#FFFFFF', label: 'Very easy' },
  2: { bg: '#5BC27F', fg: '#0A1F3C', label: 'Easy' },
  3: { bg: '#E4E8EE', fg: '#0A1F3C', label: 'Medium' },
  4: { bg: '#F08A8A', fg: '#0A1F3C', label: 'Hard' },
  5: { bg: '#9B1C1C', fg: '#FFFFFF', label: 'Very hard' },
};

export const playerShortName = (p: Pick<HubPlayer, 'firstName' | 'lastName'>) => p.lastName || p.firstName;

export interface DeadlineTask {
  key: string;
  tone: 'ok' | 'warn' | 'info';
  title: string;
  detail: string;
  /** Where the fix lives. */
  action: 'pick' | 'transfers' | null;
}

const UNAVAILABLE = new Set(['INJURED', 'SUSPENDED', 'UNAVAILABLE', 'ILL', 'LEFT']);

/**
 * A short checklist for the coming deadline, made from your own squad: players who can't play
 * in your eleven, the captain, free transfers waiting to be used and money in the bank.
 */
export function deadlineChecklist(data: MyTeamResponse | undefined): DeadlineTask[] {
  if (!data?.team || !data.nextGameweek) return [];
  const tasks: DeadlineTask[] = [];
  const starters = data.squad.filter((s) => s.slot <= 11);
  const doubtful = starters.filter((s) => UNAVAILABLE.has(s.player.status) || (s.player.chanceOfPlaying != null && s.player.chanceOfPlaying < 75));
  const captain = data.squad.find((s) => s.isCaptain);
  const noGame = starters.filter((s) => !s.nextOpponent);

  if (doubtful.length)
    tasks.push({
      key: 'doubtful',
      tone: 'warn',
      title: `${doubtful.length} starter${doubtful.length > 1 ? 's' : ''} may not play`,
      detail: doubtful.map((s) => s.player.lastName).join(', '),
      action: 'pick',
    });
  if (!captain) tasks.push({ key: 'captain', tone: 'warn', title: 'Choose a captain', detail: 'Your captain scores double points.', action: 'pick' });
  else if (UNAVAILABLE.has(captain.player.status))
    tasks.push({ key: 'captain', tone: 'warn', title: `Change your captain`, detail: `${captain.player.lastName} is flagged as ${captain.player.status.toLowerCase()}.`, action: 'pick' });
  else tasks.push({ key: 'captain', tone: 'ok', title: `Captain: ${captain.player.lastName}`, detail: captain.nextOpponent ? `Next: ${captain.nextOpponent}` : 'Set for the deadline', action: 'pick' });
  if (noGame.length)
    tasks.push({ key: 'blank', tone: 'warn', title: `${noGame.length} starter${noGame.length > 1 ? 's have' : ' has'} no match`, detail: noGame.map((s) => s.player.lastName).join(', '), action: 'pick' });

  const info = data.transfersInfo;
  if (info.unlimited) tasks.push({ key: 'transfers', tone: 'info', title: 'Unlimited free transfers', detail: 'Change as many players as you like until the first deadline.', action: 'transfers' });
  else if (data.team.freeTransfers > 0)
    tasks.push({ key: 'transfers', tone: 'info', title: `${data.team.freeTransfers} free transfer${data.team.freeTransfers > 1 ? 's' : ''} to use`, detail: `In the bank: ${formatPrice(data.team.bank)}. Extra transfers cost ${info.hitCost} points each.`, action: 'transfers' });
  if (!doubtful.length && !noGame.length && captain) tasks.unshift({ key: 'ready', tone: 'ok', title: 'Your eleven is ready', detail: 'Every starter has a match and is fit.', action: null });
  return tasks;
}

// ---------- Set-piece takers and prizes ----------

export interface SetPieceClub {
  club: ClubRef & { id: string; name: string };
  penalties: HubPlayer[];
  freeKicks: HubPlayer[];
  corners: HubPlayer[];
  note: string | null;
  /** Picked from season stats, not checked by an analyst yet. */
  provisional: boolean;
}
export const useSetPieces = () => useQuery({ queryKey: ['fantasy', 'set-pieces'], queryFn: () => api<{ updatedAt: string | null; clubs: SetPieceClub[] }>('/fantasy/set-pieces'), staleTime: 300_000 });
export const usePrizes = () => useQuery({ queryKey: ['fantasy', 'prizes'], queryFn: () => api<FantasyPrizes & { updatedAt: string | null }>('/fantasy/prizes'), staleTime: 300_000 });

export function useFantasyContentAdmin() {
  const qc = useQueryClient();
  return {
    saveSetPieces: useMutation({
      mutationFn: ({ clubId, ...body }: { clubId: string } & SetPieceTakers) => api(`/ops/fantasy/set-pieces/${clubId}`, { method: 'PUT', body }),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['fantasy', 'set-pieces'] }),
    }),
    savePrizes: useMutation({
      mutationFn: (body: FantasyPrizes) => api('/ops/fantasy/prizes', { method: 'PUT', body }),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['fantasy', 'prizes'] }),
    }),
  };
}

export const SET_PIECE_KINDS = [
  { key: 'penalties', label: 'Penalties', short: 'PEN' },
  { key: 'freeKicks', label: 'Free kicks', short: 'FK' },
  { key: 'corners', label: 'Corners', short: 'COR' },
] as const;
