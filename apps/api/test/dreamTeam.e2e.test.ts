/** Dream Team history: one legal eleven per gameweek with points, and the season's best eleven. */
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';

afterAll(() => prisma.$disconnect());

describe('dream team', () => {
  it('has an eleven with its star for every gameweek with points', async () => {
    const { body, status } = await request(createApp()).get('/api/fantasy/dream-team');
    expect(status).toBe(200);
    expect(body.weeks.length).toBeGreaterThan(0);
    for (const xi of [...body.weeks, body.overall]) {
      expect(xi.players).toHaveLength(11);
      expect(xi.players.filter((p: { player: { position: string } }) => p.player.position === 'GK')).toHaveLength(1);
      expect(xi.total).toBe(xi.players.reduce((s: number, p: { points: number }) => s + p.points, 0));
      expect(xi.star.points).toBe(Math.max(...xi.players.map((p: { points: number }) => p.points)));
    }
    const places = body.weeks.flatMap((w: { players: { player: { id: string } }[] }) => w.players.map((p) => p.player.id));
    expect(body.appearances[0].times).toBe(places.filter((id: string) => id === body.appearances[0].player.id).length);

    // The Fantasy home page shows the same eleven for its gameweek, or none while that week has no points yet.
    const hub = (await request(createApp()).get('/api/fantasy/hub')).body;
    const same = body.weeks.find((w: { number: number }) => w.number === hub.gameweek.number);
    expect(hub.teamOfTheWeek?.total).toBe(same?.total);
    expect(hub.star?.player.id).toBe(same?.star.player.id);
  });
});
