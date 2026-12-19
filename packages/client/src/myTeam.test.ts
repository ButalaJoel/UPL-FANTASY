import { DEFAULT_GAME_RULES } from '@kiwanja/core';
import { describe, expect, it } from 'vitest';
import { autoPickPlan, emptyPlan, openSlots, planAddBlocker, planPairs, planSlots, planSquad, toggleRemove, type TransferPlan } from './myTeam';
import type { MiniPlayer } from './lineup';

const P = (id: string, position: MiniPlayer['position'], clubId: string, price: number): MiniPlayer => ({ id, position, clubId, price, status: 'AVAILABLE' });
const squad: MiniPlayer[] = [
  P('g1', 'GK', 'a', 45), P('g2', 'GK', 'b', 40),
  P('d1', 'DEF', 'a', 50), P('d2', 'DEF', 'b', 45), P('d3', 'DEF', 'c', 45), P('d4', 'DEF', 'd', 40), P('d5', 'DEF', 'e', 40),
  P('m1', 'MID', 'a', 80), P('m2', 'MID', 'b', 70), P('m3', 'MID', 'c', 60), P('m4', 'MID', 'd', 50), P('m5', 'MID', 'e', 45),
  P('f1', 'FWD', 'f', 90), P('f2', 'FWD', 'g', 70), P('f3', 'FWD', 'h', 50),
];
const rules = DEFAULT_GAME_RULES;

describe('transfer plan', () => {
  it('removes a player, leaves an empty place and fills it with the same position', () => {
    let plan: TransferPlan<MiniPlayer> = toggleRemove(emptyPlan(), squad[12]);
    expect(openSlots(plan).FWD).toBe(1);
    const buy = P('x', 'FWD', 'z', 95);
    expect(planAddBlocker(squad, 5, plan, buy, rules)).toBeNull(); // 5 in bank + 90 sold
    expect(planAddBlocker(squad, 0, plan, buy, rules)).toBe('Too expensive');
    expect(planAddBlocker(squad, 5, plan, P('y', 'MID', 'z', 40), rules)).toBe('No MID place');
    plan = { ...plan, added: [buy] };
    expect(planPairs(plan)).toEqual([{ out: squad[12], in: buy }]);
    expect(planSquad(squad, plan, 5).bank).toBe(0);
    const slot = planSlots(squad, plan).find((s) => s.key === 'f1')!;
    expect(slot.player?.id).toBe('x');
    expect(slot.isNew).toBe(true);
  });

  it('keeps the club limit', () => {
    const plan = toggleRemove(emptyPlan(), squad[13]);
    expect(planAddBlocker(squad, 100, plan, P('x', 'FWD', 'a', 50), rules)).toBe('3 from club');
  });

  it('undo puts the player back and drops whoever filled the place', () => {
    let plan = toggleRemove(emptyPlan(), squad[12]);
    plan = { ...plan, added: [P('x', 'FWD', 'z', 60)] };
    plan = toggleRemove(plan, squad[12]);
    expect(plan).toEqual({ removed: [], added: [] });
  });

  it('auto-pick fills every empty place within budget, best score first', () => {
    let plan = toggleRemove(emptyPlan(), squad[12]);
    plan = toggleRemove(plan, squad[7]);
    const pool = [P('a1', 'FWD', 'z', 100), P('a2', 'FWD', 'y', 60), P('a3', 'MID', 'x', 75), P('a4', 'MID', 'w', 40)];
    const picked = autoPickPlan(squad, 0, plan, pool, rules, (p) => p.price);
    expect(openSlots(picked)).toEqual({ GK: 0, DEF: 0, MID: 0, FWD: 0 });
    expect(planSquad(squad, picked, 0).bank).toBeGreaterThanOrEqual(0);
    expect(picked.added.map((p) => p.id).sort()).toEqual(['a2', 'a3']);
  });
});
