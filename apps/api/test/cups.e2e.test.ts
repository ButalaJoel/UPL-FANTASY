/** The season cup: drawn by itself when a gameweek is locked, everyone entered, byes, results and alerts. */
import { cupSize } from '@kiwanja/core';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { ensureSeasonCup } from '../src/services/leagues.js';
import { resolveCups } from '../src/services/gameweeks.js';

const app = createApp();
let auth = {};

beforeAll(async () => {
  const { body } = await request(app).post('/api/auth/login').send({ email: 'fan@uplfantasy.test', password: 'uplfantasy123' });
  auth = { Authorization: `Bearer ${body.token}` };
  await prisma.fantasyCup.deleteMany();
  await prisma.notification.deleteMany({ where: { type: 'CUP' } });
});
afterAll(() => prisma.$disconnect());

describe('season cup', () => {
  it('enters every team once, with byes for the best seeds', async () => {
    const teams = await prisma.fantasyTeam.count({ where: { squad: { some: {} } } });
    const cup = (await ensureSeasonCup())!;
    expect(cup).toBeTruthy();
    expect(await ensureSeasonCup()).toBeNull();

    const ties = await prisma.cupFixture.findMany({ where: { cupId: cup.id } });
    const entered = ties.flatMap((t) => [t.teamAId, t.teamBId]).filter(Boolean);
    expect(new Set(entered).size).toBe(entered.length);
    // All of them, unless too few weeks are left for that many rounds.
    expect(entered.length).toBe(Math.min(teams, ties.length * 2));
    expect(ties.length * 2).toBeLessThanOrEqual(cupSize(teams));
    expect(await prisma.notification.count({ where: { type: 'CUP' } })).toBe(entered.length);
  });

  it('shows my tie on the cup page and in my leagues', async () => {
    const mine = (await request(app).get('/api/leagues/mine').set(auth)).body.cups;
    expect(mine).toHaveLength(1);
    expect(mine[0].tie).toMatchObject({ result: null });
    const page = (await request(app).get(`/api/leagues/cups/${mine[0].id}`).set(auth)).body;
    expect(page.fixtures.some((f: { teamAId: string; teamBId: string }) => [f.teamAId, f.teamBId].includes(page.myTeamId))).toBe(true);
    expect((await request(app).get(`/api/leagues/cups/${mine[0].id}`)).body.myTeamId).toBeNull();
  });

  it('decides the ties, tells both managers and draws the next round', async () => {
    const cup = await prisma.fantasyCup.findFirstOrThrow();
    const first = await prisma.cupFixture.findMany({ where: { cupId: cup.id, round: 1 } });
    await prisma.notification.deleteMany({ where: { type: 'CUP' } });
    await resolveCups(cup.seasonId, cup.startGameweek);

    const decided = await prisma.cupFixture.findMany({ where: { cupId: cup.id, round: 1 } });
    expect(decided.every((t) => t.winnerId)).toBe(true);
    const next = await prisma.cupFixture.findMany({ where: { cupId: cup.id, round: 2 } });
    expect(next).toHaveLength(first.length / 2);
    const played = first.filter((t) => t.teamAId && t.teamBId).length;
    expect(await prisma.notification.count({ where: { type: 'CUP', title: { startsWith: "You're out" } } })).toBe(played);
    expect(await prisma.notification.count({ where: { type: 'CUP' } })).toBe(played * 2 + next.length * 2);
  });
});
