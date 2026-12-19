/**
 * My Team logic shared by web and mobile: the FPL-style transfer plan (remove players, then fill the
 * empty places), auto-pick, fixture labels and the chips bar. No React, no network.
 */
import type { GameRules, Position } from '@kiwanja/core';
import type { MiniPlayer } from './lineup';
import type { ChipState, UpcomingFixture } from './types';

export const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'FWD'];
export const POSITION_LABEL: Record<Position, string> = { GK: 'Goalkeepers', DEF: 'Defenders', MID: 'Midfielders', FWD: 'Forwards' };

/** "KCC (H)" */
export const fixtureLabel = (f: Pick<UpcomingFixture, 'opponent' | 'home'>) => `${f.opponent} (${f.home ? 'H' : 'A'})`;

// ---------------------------------------------------------------------------------------
// Transfer plan

export interface TransferPlan<P extends MiniPlayer> {
  /** Squad players taken out, in the order they were removed. */
  removed: P[];
  /** Players bought to fill the empty places. */
  added: P[];
}

export const emptyPlan = <P extends MiniPlayer>(): TransferPlan<P> => ({ removed: [], added: [] });
export const planCount = (plan: TransferPlan<MiniPlayer>) => plan.added.length;

/** Places still empty, per position. */
export function openSlots(plan: TransferPlan<MiniPlayer>): Record<Position, number> {
  const out = { GK: 0, DEF: 0, MID: 0, FWD: 0 } as Record<Position, number>;
  for (const p of plan.removed) out[p.position] += 1;
  for (const p of plan.added) out[p.position] -= 1;
  return out;
}
export const openSlotCount = (plan: TransferPlan<MiniPlayer>) => Object.values(openSlots(plan)).reduce((s, n) => s + n, 0);

/** Squad and bank as they would be after the plan. */
export function planSquad<P extends MiniPlayer>(squad: P[], plan: TransferPlan<P>, bank: number) {
  const out = new Set(plan.removed.map((p) => p.id));
  return {
    players: [...squad.filter((p) => !out.has(p.id)), ...plan.added],
    bank: bank + plan.removed.reduce((s, p) => s + p.price, 0) - plan.added.reduce((s, p) => s + p.price, 0),
  };
}

/** Pair each bought player with a removed player in the same position (the order they were picked). */
export function planPairs<P extends MiniPlayer>(plan: TransferPlan<P>): { out: P; in: P }[] {
  const pairs: { out: P; in: P }[] = [];
  for (const pos of POSITIONS) {
    const outs = plan.removed.filter((p) => p.position === pos);
    const ins = plan.added.filter((p) => p.position === pos);
    for (let i = 0; i < Math.min(outs.length, ins.length); i++) pairs.push({ out: outs[i], in: ins[i] });
  }
  return pairs;
}

/** Remove a squad player, or undo: put a removed player back, or drop a player just bought. */
export function toggleRemove<P extends MiniPlayer>(plan: TransferPlan<P>, p: P): TransferPlan<P> {
  if (plan.added.some((x) => x.id === p.id)) return { ...plan, added: plan.added.filter((x) => x.id !== p.id) };
  if (plan.removed.some((x) => x.id === p.id)) {
    const removed = plan.removed.filter((x) => x.id !== p.id);
    // Restoring takes back the empty place: if it was already filled, the last buyer for it goes.
    const ins = plan.added.filter((x) => x.position === p.position);
    const outs = removed.filter((x) => x.position === p.position);
    const drop = ins.length > outs.length ? ins[ins.length - 1].id : null;
    return { removed, added: plan.added.filter((x) => x.id !== drop) };
  }
  return { ...plan, removed: [...plan.removed, p] };
}

/** Why `candidate` can't fill an empty place, or null if they can. */
export function planAddBlocker<P extends MiniPlayer>(squad: P[], bank: number, plan: TransferPlan<P>, candidate: P, rules: GameRules): string | null {
  const after = planSquad(squad, plan, bank);
  if (after.players.some((x) => x.id === candidate.id)) return 'In squad';
  if (openSlots(plan)[candidate.position] <= 0) return `No ${candidate.position} place`;
  if (after.players.filter((x) => x.clubId === candidate.clubId).length >= rules.squad.maxPerClub) return `${rules.squad.maxPerClub} from club`;
  if (candidate.price > after.bank) return 'Too expensive';
  return null;
}

export const addToPlan = <P extends MiniPlayer>(plan: TransferPlan<P>, p: P): TransferPlan<P> => ({ ...plan, added: [...plan.added, p] });

/**
 * Fill every empty place with the best affordable player (by `score`, highest first), keeping enough
 * money for the places still to fill. Respects the club limit. Places it can't fill stay empty.
 */
export function autoPickPlan<P extends MiniPlayer>(squad: P[], bank: number, plan: TransferPlan<P>, pool: P[], rules: GameRules, score: (p: P) => number = (p) => p.price): TransferPlan<P> {
  let next = plan;
  const available = pool.filter((p) => p.status === 'AVAILABLE');
  const cheapest = (pos: Position) => Math.min(...available.filter((p) => p.position === pos).map((p) => p.price), Infinity);
  for (const pos of POSITIONS) {
    while (openSlots(next)[pos] > 0) {
      const after = planSquad(squad, next, bank);
      const open = openSlots(next);
      // Money to keep back for every other empty place.
      const reserve = POSITIONS.reduce((s, q) => s + (open[q] - (q === pos ? 1 : 0)) * (Number.isFinite(cheapest(q)) ? cheapest(q) : 0), 0);
      const options = available
        .filter((p) => p.position === pos && p.price <= after.bank - reserve && !planAddBlocker(squad, bank, next, p, rules))
        .sort((a, b) => score(b) - score(a) || b.price - a.price);
      if (!options.length) break;
      next = addToPlan(next, options[0]);
    }
  }
  return next;
}

// ---------------------------------------------------------------------------------------
// Transfers pitch: every squad place, showing the bought player or an empty shirt.

export interface PlanSlot<P extends MiniPlayer> {
  key: string;
  position: Position;
  /** Who is in this place now (null when empty). */
  player: P | null;
  /** The squad player who was here before the plan (for "undo"). */
  original: P;
  isNew: boolean;
}

export function planSlots<P extends MiniPlayer>(squad: P[], plan: TransferPlan<P>): PlanSlot<P>[] {
  const pairs = planPairs(plan);
  const removed = new Set(plan.removed.map((p) => p.id));
  return POSITIONS.flatMap((pos) =>
    squad
      .filter((p) => p.position === pos)
      .map((p) => {
        if (!removed.has(p.id)) return { key: p.id, position: pos, player: p, original: p, isNew: false };
        const pair = pairs.find((x) => x.out.id === p.id);
        return { key: p.id, position: pos, player: pair?.in ?? null, original: p, isNew: !!pair };
      }),
  );
}

// ---------------------------------------------------------------------------------------
// Chips

export const chipTone = (c: ChipState) => (c.status === 'ACTIVE' ? 'active' : c.status === 'AVAILABLE' ? 'available' : 'off');
export const chipStatusText = (c: ChipState) =>
  c.status === 'ACTIVE' ? 'Active' : c.status === 'PLAYED' ? (c.gameweek ? `Played GW${c.gameweek}` : 'Played') : c.status === 'UNAVAILABLE' ? 'Not this week' : c.chip === 'WILDCARD' && (c.left ?? 0) > 1 ? `Play · ${c.left} left` : 'Play';
export const activeChip = (chips: ChipState[] | undefined) => chips?.find((c) => c.status === 'ACTIVE') ?? null;
