/** Free Hit: free transfers for one gameweek, frozen at the deadline, then the saved squad comes back. */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { nextGameweek, startGameweek } from '../src/services/gameweeks.js';

const app = createApp();
let token = '';
const auth = () => ({ Authorization: `Bearer ${token}` });
const me = async () => (await request(app).get('/api/fantasy/me').set(auth())).body;
const ids = (m: { squad: { playerId: string }[] }) => m.squad.map((s) => s.playerId).sort();
const chip = (active: boolean) => request(app).post('/api/fantasy/chips').set(auth()).send({ chip: 'FREE_HIT', active });

/** Swap `n` squad players for affordable ones, through the transfers API. */
async function swapPlayers(n: number) {
  const m = await me();
  const squad = m.squad as { playerId: string; player: { position: 'GK' | 'DEF' | 'MID' | 'FWD'; price: number; clubId: string } }[];
  const taken = new Set(squad.map((s) => s.playerId));
  const clubs = new Map<string, number>();
  for (const s of squad) clubs.set(s.player.clubId, (clubs.get(s.player.clubId) ?? 0) + 1);
  const transfers = [];
  // From the bench up. Someone at the lowest price of all has no cheaper replacement, so skip them.
  for (const s of [...squad].reverse()) {
    if (transfers.length === n) break;
    const options = await prisma.player.findMany({ where: { active: true, position: s.player.position, price: { lte: s.player.price }, id: { notIn: [...taken] } }, orderBy: { price: 'asc' } });
    const inn = options.find((p) => (clubs.get(p.clubId) ?? 0) < 3);
    if (!inn) continue;
    clubs.set(inn.clubId, (clubs.get(inn.clubId) ?? 0) + 1);
    taken.add(inn.id);
    transfers.push({ outId: s.playerId, inId: inn.id });
  }
  expect(transfers).toHaveLength(n);
  return request(app).post('/api/fantasy/transfers').set(auth()).send({ transfers });
}

beforeAll(async () => {
  token = (await request(app).post('/api/auth/login').send({ email: 'fan@uplfantasy.test', password: 'uplfantasy123' })).body.token;
});
afterAll(async () => {
  await prisma.fantasyChip.deleteMany();
  await prisma.$disconnect();
});

describe('free hit', () => {
  it('makes every transfer free, and cancelling puts the old squad and bank back', async () => {
    const before = await me();
    expect((await chip(true)).status).toBe(200);
    const moved = await swapPlayers(4);
    expect(moved.status).toBe(200);
    expect(moved.body).toMatchObject({ cost: 0, freeUsed: 0, freeHit: true });
    expect(ids(await me())).not.toEqual(ids(before));

    expect((await chip(false)).status).toBe(200);
    const after = await me();
    expect(ids(after)).toEqual(ids(before));
    expect(after.team.bank).toBe(before.team.bank);
    expect(after.team.freeTransfers).toBe(before.team.freeTransfers);
    expect(await prisma.fantasyTransfer.count({ where: { teamId: before.team.id, isFreeHit: true } })).toBe(0);
  });

  it('plays the Free Hit squad in its gameweek and restores the saved squad afterwards', async () => {
    const before = await me();
    const gw = (await nextGameweek(before.team.seasonId))!;
    await chip(true);
    await swapPlayers(4);
    const freeHitSquad = ids(await me());

    await startGameweek(gw.id, null);
    const picks = await prisma.fantasyGameweekPick.findMany({ where: { teamId: before.team.id, gameweekId: gw.id } });
    expect(picks.map((p) => p.playerId).sort()).toEqual(freeHitSquad);

    const after = await me();
    expect(ids(after)).toEqual(ids(before));
    expect(after.team.bank).toBe(before.team.bank);
    expect(after.squad.map((s: { slot: number; isCaptain: boolean }) => [s.slot, s.isCaptain])).toEqual(before.squad.map((s: { slot: number; isCaptain: boolean }) => [s.slot, s.isCaptain]));
    expect(after.live.chip).toBe('FREE_HIT');
    expect(after.live.score.transferCost).toBe(0);
    expect(after.chips.find((c: { chip: string }) => c.chip === 'FREE_HIT')).toMatchObject({ status: 'PLAYED', gameweek: gw.number });
  });
});
