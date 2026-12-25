/** Fans' Team of the Week: the poll, and picking a legal eleven from the shortlist. */
import { POSITIONS, type Position } from '@kiwanja/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { shortName } from './format';
import type { TeamPoll, TeamPollCandidate } from './types';

export const useTeamPoll = () => useQuery({ queryKey: ['votes', 'totw'], queryFn: () => api<TeamPoll | null>('/votes/team-of-the-week') });

/** Places per position in a formation such as "4-3-3". */
export function formationSlots(formation: string): Record<Position, number> {
  const [d, m, f] = formation.split('-').map(Number);
  return { GK: 1, DEF: d, MID: m, FWD: f };
}

/** Keeps the picks that still fit after switching formation (the earliest picks in each line stay). */
export function fitFormation(picks: string[], positionOf: (id: string) => Position | undefined, formation: string): string[] {
  const left = formationSlots(formation);
  return picks.filter((id) => {
    const pos = positionOf(id);
    if (!pos || left[pos] <= 0) return false;
    left[pos] -= 1;
    return true;
  });
}

export const formationOf = (ids: string[], positionOf: (id: string) => Position | undefined) => (['DEF', 'MID', 'FWD'] as const).map((p) => ids.filter((id) => positionOf(id) === p).length).join('-');

export interface TeamSlot {
  key: string;
  position: Position;
  candidate: TeamPollCandidate | null;
}

/** State behind the vote page: formation, picks, the pitch and saving. */
export function useTeamVote() {
  const qc = useQueryClient();
  const poll = useTeamPoll();
  const data = poll.data ?? null;
  const [formation, setFormationState] = useState('4-3-3');
  const [picks, setPicks] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const byId = useMemo(() => new Map((data?.candidates ?? []).map((c) => [c.player.id, c])), [data]);
  const positionOf = (id: string) => byId.get(id)?.player.position;

  // Start from the saved vote. A refetch must not throw away picks the fan is still making.
  const saved = data?.myTeam?.join() ?? '';
  useEffect(() => {
    if (!data) return;
    setPicks(data.myTeam ?? []);
    setEditing(!data.myTeam);
    if (data.myTeam) setFormationState(formationOf(data.myTeam, (id) => data.candidates.find((c) => c.player.id === id)?.player.position));
    else setFormationState((f) => (data.formations.includes(f) ? f : data.formations[0]));
  }, [data?.gameweek.id, saved]); // eslint-disable-line react-hooks/exhaustive-deps

  const slots = formationSlots(formation);
  const line = (ids: string[], pos: Position, size: number): TeamSlot[] => {
    const mine = ids.filter((id) => positionOf(id) === pos);
    return Array.from({ length: size }, (_, i) => ({ key: mine[i] ?? `${pos}-${i}`, position: pos, candidate: mine[i] ? byId.get(mine[i]) ?? null : null }));
  };
  const save = useMutation({
    mutationFn: () => api<TeamPoll>('/votes/team-of-the-week', { body: { playerIds: picks } }),
    onSuccess: (p) => {
      qc.setQueryData(['votes', 'totw'], p);
      setEditing(false);
    },
  });
  return {
    poll,
    data,
    formation,
    picks,
    editing,
    startEditing: () => setEditing(true),
    setFormation: (f: string) => {
      setFormationState(f);
      setPicks((p) => fitFormation(p, positionOf, f));
    },
    /** Adds a player, or takes them out again. A full line ignores the tap. */
    toggle: (id: string) =>
      setPicks((p) => {
        if (p.includes(id)) return p.filter((x) => x !== id);
        const pos = positionOf(id);
        return pos && p.filter((x) => positionOf(x) === pos).length < slots[pos] ? [...p, id] : p;
      }),
    lineFull: (pos: Position) => picks.filter((id) => positionOf(id) === pos).length >= slots[pos],
    myXI: POSITIONS.flatMap((pos) => line(picks, pos, slots[pos])),
    fansXI: data?.fansTeam ? POSITIONS.flatMap((pos) => line(data.fansTeam!.playerIds, pos, formationSlots(data.fansTeam!.formation)[pos])) : null,
    complete: picks.length === 11,
    save,
  };
}

export const candidateCaption = (c: TeamPollCandidate, showVotes: boolean) => (showVotes ? `${c.pct}%` : c.points != null ? `${c.points} pts` : c.player.club.shortName);
export const candidateName = (c: TeamPollCandidate) => shortName(c.player);
/** Why these players are on the list. */
export const pollBasisNote = (p: TeamPoll) =>
  p.basis === 'points'
    ? 'The shortlist is the gameweek’s top players by fantasy points.'
    : 'Only the scores of this gameweek were recorded, not who played. The shortlist is based on results and season numbers, so some of these players may not have featured.';
