/** Team of the Week vote, match context, alerts for followed clubs and share previews. */
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { sendDueClubAlerts } from '../src/services/clubAlerts.js';
import { previewFor, withPreview } from '../src/services/sharePreview.js';

const app = createApp();
const tokens: Record<string, string> = {};
const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });
let fanId = '';
const HOUR = 3600_000;
const alerts = (key: string) => prisma.notification.findMany({ where: { key } });

beforeAll(async () => {
  for (const who of ['fan', 'admin', 'supervisor']) tokens[who] = (await request(app).post('/api/auth/login').send({ email: `${who}@uplfantasy.test`, password: 'uplfantasy123' })).body.token;
  fanId = (await prisma.user.findUniqueOrThrow({ where: { email: 'fan@uplfantasy.test' } })).id;
});
afterAll(async () => {
  await prisma.fanTeamVote.deleteMany();
  await prisma.notification.deleteMany({ where: { key: { not: null } } });
  await prisma.user.update({ where: { id: fanId }, data: { followedClubIds: [] } });
  await prisma.$disconnect();
});

type Candidate = { player: { id: string; position: string }; votes: number };
const pick = (cs: Candidate[], shape: Record<string, number>, skip = 0) => Object.entries(shape).flatMap(([pos, n]) => cs.filter((c) => c.player.position === pos).slice(skip, skip + n).map((c) => c.player.id));

describe('Team of the Week vote', () => {
  it('takes one legal eleven per fan and counts it', async () => {
    const poll = (await request(app).get('/api/votes/team-of-the-week')).body;
    expect(poll.basis).toBe('points');
    expect(poll.fansTeam).toBeNull();
    const send = (playerIds: string[]) => request(app).post('/api/votes/team-of-the-week').set(auth('fan')).send({ playerIds });
    const good = pick(poll.candidates, { GK: 1, DEF: 4, MID: 4, FWD: 2 });
    expect((await request(app).post('/api/votes/team-of-the-week').send({ playerIds: good })).status).toBe(401);
    expect((await send(good.slice(1))).status).toBe(400);
    expect((await send([...good.slice(1), good[1]])).status).toBe(400);
    expect((await send([...good.slice(1), 'nobody'])).status).toBe(400);
    expect((await send(pick(poll.candidates, { GK: 2, DEF: 4, MID: 3, FWD: 2 }))).status).toBe(400);
    const r = await send(good);
    expect(r.status).toBe(200);
    expect(r.body.totalVotes).toBe(1);
    expect([...r.body.fansTeam.playerIds].sort()).toEqual([...good].sort());
    const changed = await send(pick(poll.candidates, { GK: 1, DEF: 3, MID: 4, FWD: 3 }));
    expect(changed.body.totalVotes).toBe(1);
    expect(changed.body.fansTeam.formation).toBe('3-4-3');
  });

  it('falls back to results when a gameweek has scores but no player stats', async () => {
    const poll = (await request(app).get('/api/votes/team-of-the-week')).body;
    const next = await prisma.gameweek.findFirstOrThrow({ where: { number: { gt: poll.gameweek.number }, fixtures: { some: { status: 'SCHEDULED' } } }, orderBy: { number: 'desc' }, include: { fixtures: true } });
    const ids = next.fixtures.map((f) => f.id);
    await prisma.fixture.updateMany({ where: { id: { in: ids } }, data: { status: 'PUBLISHED', homeScore: 2, awayScore: 0 } });
    try {
      const r = (await request(app).get('/api/votes/team-of-the-week')).body;
      expect(r.gameweek.id).toBe(next.id);
      expect(r.basis).toBe('results');
      expect(r.candidates.every((c: { points: number | null }) => c.points === null)).toBe(true);
      expect(pick(r.candidates, { GK: 1, DEF: 4, MID: 4, FWD: 2 })).toHaveLength(11);
    } finally {
      await prisma.fixture.updateMany({ where: { id: { in: ids } }, data: { status: 'SCHEDULED', homeScore: 0, awayScore: 0 } });
    }
  });
});

describe('match context', () => {
  it('gives form from before kick-off, table places and earlier meetings', async () => {
    const f = await prisma.fixture.findFirstOrThrow({ where: { status: 'PUBLISHED', gameweek: { number: 2 } } });
    const r = await request(app).get(`/api/matches/${f.id}/context`);
    expect(r.status).toBe(200);
    expect(r.body.home.standing.clubId).toBe(f.homeClubId);
    for (const m of [...r.body.home.form, ...r.body.away.form]) expect(new Date(m.kickoffAt).getTime()).toBeLessThan(f.kickoffAt.getTime());
    expect(r.body.headToHead.every((m: { id: string }) => m.id !== f.id)).toBe(true);
    expect((await request(app).get('/api/matches/nope/context')).status).toBe(404);
  });
});

describe('alerts for followed clubs', () => {
  it('sends each alert once, only for followed clubs and only for the types a fan wants', async () => {
    const f = await prisma.fixture.findFirstOrThrow({ where: { status: 'SCHEDULED' }, orderBy: { kickoffAt: 'desc' } });
    const old = f.kickoffAt;
    await prisma.fixture.update({ where: { id: f.id }, data: { kickoffAt: new Date(Date.now() + 0.75 * HOUR) } });
    await sendDueClubAlerts();
    expect(await alerts(`soon:${f.id}`)).toHaveLength(0);

    await request(app).post('/api/auth/me/follow').set(auth('fan')).send({ kind: 'club', id: f.awayClubId });
    await request(app).patch('/api/auth/me').set(auth('fan')).send({ clubAlertTypes: ['FULL_TIME'] });
    await sendDueClubAlerts();
    expect(await alerts(`soon:${f.id}`)).toHaveLength(0);

    const all = await request(app).patch('/api/auth/me').set(auth('fan')).send({ clubAlertTypes: ['REMINDER', 'KICK_OFF', 'GOALS', 'FULL_TIME', 'NEWS'] });
    expect(all.body.user.clubAlertTypes).toContain('GOALS');
    expect((await request(app).patch('/api/auth/me').set(auth('fan')).send({ clubAlertTypes: ['SPAM'] })).status).toBe(400);
    await sendDueClubAlerts();
    await sendDueClubAlerts();
    const sent = await alerts(`soon:${f.id}`);
    expect(sent.map((n) => n.userId)).toEqual([fanId]);

    // An imported result is announced too.
    await prisma.fixture.update({ where: { id: f.id }, data: { kickoffAt: new Date(Date.now() - 2 * HOUR), status: 'PUBLISHED', homeScore: 1, awayScore: 3 } });
    await sendDueClubAlerts();
    expect((await alerts(`ft:${f.id}`))[0].title).toContain('1-3');
    await prisma.fixture.update({ where: { id: f.id }, data: { kickoffAt: old, status: 'SCHEDULED', homeScore: 0, awayScore: 0 } });
  });

  it('announces a live goal with the score, and says so when it is ruled out', async () => {
    const f = await prisma.fixture.findFirstOrThrow({ where: { status: 'SCHEDULED', gameweek: { status: 'UPCOMING' } }, orderBy: { kickoffAt: 'desc' } });
    const squad = await prisma.player.findMany({ where: { clubId: f.homeClubId }, take: 11 });
    await prisma.matchSquadEntry.createMany({ data: squad.map((p) => ({ fixtureId: f.id, playerId: p.id, side: 'HOME' as const, isStarter: true, position: p.position })), skipDuplicates: true });
    await prisma.fixture.update({ where: { id: f.id }, data: { status: 'FIRST_HALF', periodStartedAt: new Date() } });
    await request(app).post('/api/auth/me/follow').set(auth('fan')).send({ kind: 'club', id: f.homeClubId });
    const goal = (at: Date, playerId: string) =>
      request(app).post(`/api/ops/matches/${f.id}/events`).set(auth('admin')).send({ clientEventId: randomUUID(), code: 'GOAL', side: 'HOME', playerId, minute: 5, clientRecordedAt: at.toISOString() });
    const r = await goal(new Date(), squad[0].id);
    expect(r.status).toBeLessThan(300);
    const id = (r.body.event ?? r.body).id;
    expect((await alerts(`goal:${id}`))[0].title).toContain('1-0');
    const late = await goal(new Date(Date.now() - HOUR), squad[1].id);
    expect(await alerts(`goal:${(late.body.event ?? late.body).id}`)).toHaveLength(0);
    const off = await request(app).post(`/api/ops/matches/events/${id}/resolve`).set(auth('supervisor')).send({ decision: 'VOID', note: 'Offside' });
    expect(off.status).toBeLessThan(300);
    expect((await alerts(`goal-off:${id}`))[0].title).toContain('1-0');
    // Put the match back so other suites find an untouched season.
    const where = { fixtureId: f.id };
    await prisma.$transaction([
      prisma.matchEvent.deleteMany({ where }),
      prisma.playerFixturePoints.deleteMany({ where }),
      prisma.playerMatchStat.deleteMany({ where }),
      prisma.teamMatchStat.deleteMany({ where }),
      prisma.matchSquadEntry.deleteMany({ where }),
      prisma.fixture.update({ where: { id: f.id }, data: { status: 'SCHEDULED', periodStartedAt: null, homeScore: 0, awayScore: 0 } }),
    ]);
  });
});

describe('share previews', () => {
  it('describes a match and escapes what it puts in the page', async () => {
    const f = await prisma.fixture.findFirstOrThrow({ where: { status: 'PUBLISHED' }, include: { homeClub: true } });
    const p = await previewFor(`/match/${f.id}`);
    expect(p.title).toContain(f.homeClub.name);
    expect(p.description).toContain('Full-time');
    expect((await previewFor('/news/%E0%A4%A')).title).toBe('UPL Fantasy');
    const html = withPreview('<head></head>', { title: '"><script>$&', description: 'x' }, '/');
    expect(html).not.toContain('<script>');
    expect(html).toContain('$&amp;');
  });
});
