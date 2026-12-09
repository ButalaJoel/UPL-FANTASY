/** League table, club pages, following and the Player of the Week fan vote. */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

const app = createApp();
let token = '';
const auth = () => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  const r = await request(app).post('/api/auth/login').send({ email: 'fan@uplfantasy.test', password: 'uplfantasy123' });
  token = r.body.token;
});
afterAll(async () => {
  await prisma.fanVote.deleteMany();
  await prisma.$disconnect();
});

describe('season', () => {
  it('builds a league table with every club, ranked by points', async () => {
    const r = await request(app).get('/api/table');
    expect(r.status).toBe(200);
    const clubs = await prisma.club.count();
    expect(r.body.rows).toHaveLength(clubs);
    const pts = r.body.rows.map((x: { points: number }) => x.points);
    expect([...pts].sort((a, b) => b - a)).toEqual(pts);
    for (const row of r.body.rows) expect(row.points).toBe(row.won * 3 + row.drawn);
  });

  it('serves a club page with its squad, fixtures and table position', async () => {
    const club = await prisma.club.findFirstOrThrow();
    const r = await request(app).get(`/api/clubs/${club.id}`);
    expect(r.status).toBe(200);
    expect(r.body.club.id).toBe(club.id);
    expect(r.body.standing.clubId).toBe(club.id);
    expect(r.body.squad.every((p: { clubId: string }) => p.clubId === club.id)).toBe(true);
    expect((await request(app).get('/api/clubs/nope')).status).toBe(404);
  });

  it('lets a fan follow and unfollow a club', async () => {
    const club = await prisma.club.findFirstOrThrow();
    expect((await request(app).post('/api/auth/me/follow').send({ kind: 'club', id: club.id })).status).toBe(401);
    const on = await request(app).post('/api/auth/me/follow').set(auth()).send({ kind: 'club', id: club.id });
    expect(on.body.user.followedClubIds).toContain(club.id);
    expect((await request(app).get(`/api/clubs/${club.id}`)).body.club.followers).toBe(1);
    const off = await request(app).post('/api/auth/me/follow').set(auth()).send({ kind: 'club', id: club.id, follow: false });
    expect(off.body.user.followedClubIds).not.toContain(club.id);
    expect((await request(app).post('/api/auth/me/follow').set(auth()).send({ kind: 'club', id: 'nope' })).status).toBe(400);
  });

  it('takes one Player of the Week vote per fan, only for shortlisted players', async () => {
    const poll = (await request(app).get('/api/votes/player-of-the-week')).body;
    if (!poll) {
      expect((await request(app).post('/api/votes/player-of-the-week').set(auth()).send({ playerId: 'x' })).status).toBe(400);
      return;
    }
    const [a, b] = poll.candidates;
    expect((await request(app).post('/api/votes/player-of-the-week').set(auth()).send({ playerId: 'not-listed' })).status).toBe(400);
    const first = await request(app).post('/api/votes/player-of-the-week').set(auth()).send({ playerId: a.player.id });
    expect(first.body.myVote).toBe(a.player.id);
    expect(first.body.totalVotes).toBe(1);
    if (b) {
      const second = await request(app).post('/api/votes/player-of-the-week').set(auth()).send({ playerId: b.player.id });
      expect(second.body.totalVotes).toBe(1);
      expect(second.body.candidates.find((c: { player: { id: string } }) => c.player.id === b.player.id).pct).toBe(100);
    }
  });
});
