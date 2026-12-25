/** Past seasons: empty until a season is over, then its champions, cup winner and each manager's record. */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

const app = createApp();
let auth = {};
let seasonId = '';

beforeAll(async () => {
  const { body } = await request(app).post('/api/auth/login').send({ email: 'fan@uplfantasy.test', password: 'uplfantasy123' });
  auth = { Authorization: `Bearer ${body.token}` };
});
afterAll(async () => {
  await prisma.fantasyCup.deleteMany({ where: { seasonId } });
  await prisma.fantasyTeam.deleteMany({ where: { seasonId } });
  await prisma.season.deleteMany({ where: { id: seasonId } });
  await prisma.$disconnect();
});

describe('past seasons', () => {
  it('shows only my running season while none has finished', async () => {
    const { body } = await request(app).get('/api/fantasy/seasons').set(auth);
    expect(body.seasons).toEqual([]);
    expect(body.current).toBeTruthy();
    expect(body.mine).toHaveLength(1);
    expect(body.mine[0].finished).toBe(false);
    expect((await request(app).get('/api/fantasy/seasons')).body.mine).toEqual([]);
  });

  it('keeps the podium, cup winner and my rank of a finished season', async () => {
    const now = await prisma.season.findFirstOrThrow({ where: { isCurrent: true } });
    const season = await prisma.season.create({ data: { competitionId: now.competitionId, name: 'Finished test season', startDate: new Date('2020-08-01'), endDate: new Date('2021-05-31') } });
    seasonId = season.id;
    const fan = await prisma.user.findUniqueOrThrow({ where: { email: 'fan@uplfantasy.test' } });
    const others = await prisma.user.findMany({ where: { id: { not: fan.id } }, take: 3 });
    const points = [90, 80, 80, 70];
    const teams = [];
    for (const [i, u] of [others[0], others[1], fan, others[2]].entries()) teams.push(await prisma.fantasyTeam.create({ data: { userId: u.id, seasonId, name: `Past ${i}`, bank: 0, totalPoints: points[i] } }));
    await prisma.fantasyCup.create({ data: { seasonId, name: 'Past Cup', startGameweek: 1, maxEntrants: 4, method: 'SEEDED', seed: 1, status: 'FINISHED', winnerTeamId: teams[3].id } });

    const { body } = await request(app).get('/api/fantasy/seasons').set(auth);
    expect(body.seasons).toHaveLength(1);
    expect(body.seasons[0]).toMatchObject({ name: 'Finished test season', managers: 4, dreamTeam: null, cups: [{ name: 'Past Cup', teamName: 'Past 3' }] });
    expect(body.seasons[0].podium.map((p: { rank: number }) => p.rank)).toEqual([1, 2, 2]);
    expect(body.mine.find((m: { seasonId: string }) => m.seasonId === seasonId)).toMatchObject({ finished: true, points: 80, rank: 2, managers: 4 });
    // The running season stays first, and is still running.
    expect(body.mine[0].finished).toBe(false);
  });
});
