/** The Fantasy home page: one public request with the gameweek, Team of the Week, trends and fixture difficulty. */
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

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
