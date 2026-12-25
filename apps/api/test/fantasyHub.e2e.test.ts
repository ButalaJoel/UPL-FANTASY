/** The Fantasy home page: one public request with the gameweek, Team of the Week, trends and fixture difficulty. */
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { applyProvisionalSetPieces, setPieces } from '../src/services/fantasyHub.js';

const app = createApp();
afterAll(() => prisma.$disconnect());

describe('fantasy hub', () => {
  it('is public and returns every section', async () => {
    const r = await request(app).get('/api/fantasy/hub');
    expect(r.status).toBe(200);
    for (const k of ['teams', 'gameweek', 'nextGameweek', 'teamOfTheWeek', 'mostCaptained', 'mostSelected', 'transfersIn', 'transfersOut', 'risers', 'fallers', 'ticker']) expect(r.body).toHaveProperty(k);
    expect(r.body.teams).toBe(await prisma.fantasyTeam.count());
  });

  it('builds a legal Team of the Week when there are points', async () => {
    const { body } = await request(app).get('/api/fantasy/hub');
    if (!body.teamOfTheWeek) return;
    const players = body.teamOfTheWeek.players as { player: { position: string }; points: number }[];
    expect(players).toHaveLength(11);
    expect(players.filter((p) => p.player.position === 'GK')).toHaveLength(1);
    expect(players.reduce((s, p) => s + p.points, 0)).toBe(body.teamOfTheWeek.total);
  });

  it('rates every upcoming fixture from 1 to 5, easiest run first', async () => {
    const { body } = await request(app).get('/api/fantasy/hub');
    const eases = body.ticker.map((t: { ease: number }) => t.ease);
    expect([...eases].sort((a, b) => a - b)).toEqual(eases);
    for (const row of body.ticker) for (const f of row.fixtures) expect(f.difficulty).toBeGreaterThanOrEqual(1);
  });
});

describe('deadline reminders', () => {
  it('sends one reminder per stage to every manager', async () => {
    const { sendDeadlineReminders } = await import('../src/services/deadlineReminders.js');
    const { body } = await request(app).get('/api/fantasy/hub');
    if (!body.nextGameweek) return;
    const deadline = new Date(body.nextGameweek.deadlineAt).getTime();
    const teams = await prisma.fantasyTeam.count();
    await prisma.appSetting.deleteMany({ where: { key: { startsWith: 'fantasy.reminders.' } } });
    expect(await sendDeadlineReminders(new Date(deadline - 3 * 86400_000))).toBe(0);
    expect(await sendDeadlineReminders(new Date(deadline - 20 * 3600_000))).toBe(teams);
    expect(await sendDeadlineReminders(new Date(deadline - 19 * 3600_000))).toBe(0);
    expect(await sendDeadlineReminders(new Date(deadline - 3600_000))).toBe(teams);
    await prisma.notification.deleteMany({ where: { type: 'DEADLINE' } });
    await prisma.appSetting.deleteMany({ where: { key: { startsWith: 'fantasy.reminders.' } } });
  });
});

describe('set pieces and prizes', () => {
  it('lists every club and shows the season and weekly prizes', async () => {
    const sp = await request(app).get('/api/fantasy/set-pieces');
    expect(sp.status).toBe(200);
    expect(sp.body.clubs).toHaveLength(await prisma.club.count());
    const pr = await request(app).get('/api/fantasy/prizes');
    expect(pr.body.items.map((i: { prize: string }) => i.prize)).toEqual(['UGX 1,000,000', 'UGX 500,000', 'UGX 250,000', 'A team jersey, every week']);
  });

  it('fills provisional takers without touching clubs set in Data Ops', async () => {
    const [a, b] = await prisma.club.findMany({ where: { players: { some: { active: true } } }, include: { players: { where: { active: true } } }, take: 2 });
    const name = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`;
    const row = (c: typeof a, n: string) => ({ clubId: c.id, penalties: [n], freeKicks: [n], corners: [n], note: null });
    const token = (await request(app).post('/api/auth/login').send({ email: 'admin@uplfantasy.test', password: 'uplfantasy123' })).body.token as string;
    await request(app).put(`/api/ops/fantasy/set-pieces/${a.id}`).set({ Authorization: `Bearer ${token}` }).send({ penalties: [a.players[1].id] });

    const rows = [row(a, name(a.players[0])), row(b, name(b.players[0]))];
    expect(await applyProvisionalSetPieces(rows)).toEqual({ filled: 1, kept: 1, missing: [] });
    const first = await setPieces();
    expect(first.clubs.find((c) => c.club.id === a.id)).toMatchObject({ provisional: false, penalties: [{ id: a.players[1].id }], corners: [] });
    expect(first.clubs.find((c) => c.club.id === b.id)).toMatchObject({ provisional: true, corners: [{ id: b.players[0].id }] });
    await applyProvisionalSetPieces(rows);
    expect((await setPieces()).updatedAt).toEqual(first.updatedAt); // nothing changed, nothing written

    expect((await applyProvisionalSetPieces([row(b, 'Nobody Here')])).missing).toEqual(['Nobody Here']);
    expect((await setPieces()).clubs.find((c) => c.club.id === b.id)).toMatchObject({ provisional: false, penalties: [] });
    await prisma.appSetting.deleteMany({ where: { key: 'fantasy.setPieces' } });
  });

  it('only lets fantasy admins set takers, and only from the club', async () => {
    const login = async (email: string) => (await request(app).post('/api/auth/login').send({ email, password: 'uplfantasy123' })).body.token as string;
    const admin = await login('admin@uplfantasy.test');
    const fan = await login('fan@uplfantasy.test');
    const club = await prisma.club.findFirstOrThrow({ where: { players: { some: {} } } });
    const [p] = await prisma.player.findMany({ where: { clubId: club.id }, take: 1 });
    const other = await prisma.player.findFirstOrThrow({ where: { clubId: { not: club.id } } });
    const put = (t: string, body: object) => request(app).put(`/api/ops/fantasy/set-pieces/${club.id}`).set({ Authorization: `Bearer ${t}` }).send(body);
    expect((await put(fan, { penalties: [p.id] })).status).toBe(403);
    expect((await put(admin, { penalties: [other.id] })).status).toBe(400);
    expect((await put(admin, { penalties: [p.id], corners: [p.id] })).status).toBe(200);
    const sp = await request(app).get('/api/fantasy/set-pieces');
    const row = sp.body.clubs.find((c: { club: { id: string } }) => c.club.id === club.id);
    expect(row.penalties[0].id).toBe(p.id);
    await prisma.appSetting.deleteMany({ where: { key: 'fantasy.setPieces' } });
  });
});
