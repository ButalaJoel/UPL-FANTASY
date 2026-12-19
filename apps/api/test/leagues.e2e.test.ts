/** Leagues: FPL-style groups, rank movement, club fans league, invite preview and league admin. */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

const app = createApp();
const login = async (email: string) => (await request(app).post('/api/auth/login').send({ email, password: 'uplfantasy123' })).body.token as string;
let fan = '';
let other = '';
let leagueId = '';
let code = '';

beforeAll(async () => {
  fan = await login('fan@uplfantasy.test');
  other = await login('manager1@uplfantasy.test');
});
afterAll(async () => {
  if (leagueId) await prisma.fantasyLeague.delete({ where: { id: leagueId } }).catch(() => undefined);
  await prisma.user.update({ where: { email: 'fan@uplfantasy.test' }, data: { favouriteClubId: null } });
  await prisma.$disconnect();
});

describe('leagues', () => {
  it('groups my leagues and puts me in my favourite club fans league', async () => {
    const club = await prisma.club.findFirstOrThrow();
    await request(app).patch('/api/auth/me').set('Authorization', `Bearer ${fan}`).send({ favouriteClubId: club.id }).expect(200);
    const r = await request(app).get('/api/leagues/mine').set('Authorization', `Bearer ${fan}`);
    expect(r.status).toBe(200);
    const fans = r.body.leagues.find((l: { clubId: string | null }) => l.clubId === club.id);
    expect(fans.name).toBe(`${club.name} fans`);
    expect(fans.category).toBe('GENERAL');
    expect(fans.myRank).toBe(1);
    const overall = r.body.leagues.find((l: { isSystem: boolean; clubId: string | null }) => l.isSystem && !l.clubId);
    expect(overall.myRank).toBeGreaterThanOrEqual(1);
    // Club leagues aren't listed as public leagues to join, and you can't leave them by hand.
    const pub = await request(app).get('/api/leagues/public');
    expect(pub.body.some((l: { clubId: string | null }) => l.clubId)).toBe(false);
    expect((await request(app).delete(`/api/leagues/${fans.id}/membership`).set('Authorization', `Bearer ${fan}`)).status).toBe(403);
  });

  it('shows standings with a last rank field and my place', async () => {
    const created = await request(app).post('/api/leagues').set('Authorization', `Bearer ${fan}`).send({ name: 'Test Office', type: 'CLASSIC' });
    expect(created.status).toBe(201);
    leagueId = created.body.id;
    code = created.body.code;
    const preview = await request(app).get(`/api/leagues/code/${code.toLowerCase()}`);
    expect(preview.body.name).toBe('Test Office');
    expect((await request(app).post('/api/leagues/join').set('Authorization', `Bearer ${other}`).send({ code })).status).toBe(200);
    expect((await request(app).post('/api/leagues/join').set('Authorization', `Bearer ${other}`).send({ code })).status).toBe(409);
    const r = await request(app).get(`/api/leagues/${leagueId}`).set('Authorization', `Bearer ${fan}`);
    expect(r.body.me).toMatchObject({ isMember: true, isOwner: true });
    expect(r.body.standings.rows).toHaveLength(2);
    expect(r.body.standings.rows[0]).toHaveProperty('lastRank');
    // Strangers see the league but not its code.
    const anon = await request(app).get(`/api/leagues/${leagueId}`);
    expect(anon.body.league.code).toBe('');
  });

  it('lets only the admin rename the league and remove a team', async () => {
    expect((await request(app).patch(`/api/leagues/${leagueId}`).set('Authorization', `Bearer ${other}`).send({ name: 'Hijacked' })).status).toBe(403);
    expect((await request(app).patch(`/api/leagues/${leagueId}`).set('Authorization', `Bearer ${fan}`).send({ name: 'Test Office FC' })).body.name).toBe('Test Office FC');
    const otherTeam = await prisma.fantasyTeam.findFirstOrThrow({ where: { user: { email: 'manager1@uplfantasy.test' } } });
    expect((await request(app).delete(`/api/leagues/${leagueId}/members/${otherTeam.id}`).set('Authorization', `Bearer ${other}`)).status).toBe(403);
    expect((await request(app).delete(`/api/leagues/${leagueId}/members/${otherTeam.id}`).set('Authorization', `Bearer ${fan}`)).status).toBe(200);
    const r = await request(app).get(`/api/leagues/${leagueId}`).set('Authorization', `Bearer ${fan}`);
    expect(r.body.standings.rows).toHaveLength(1);
  });
});
