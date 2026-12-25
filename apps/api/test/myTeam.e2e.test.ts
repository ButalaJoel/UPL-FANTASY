/** My Team: chips, fixture difficulty on each squad player, and gameweek points context. */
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
  await prisma.fantasyChip.deleteMany();
  await prisma.$disconnect();
});

type ChipState = { chip: string; status: string };

describe('my team', () => {
  it('sends each squad player with upcoming fixtures, difficulty and stats, plus the chips bar', async () => {
    const r = await request(app).get('/api/fantasy/me').set(auth());
    expect(r.status).toBe(200);
    expect(r.body.squad).toHaveLength(15);
    for (const s of r.body.squad) {
      expect(Array.isArray(s.nextFixtures)).toBe(true);
      for (const f of s.nextFixtures) expect(f.difficulty).toBeGreaterThanOrEqual(1);
      expect(typeof s.player.stats.totalPoints).toBe('number');
    }
    const chips = r.body.chips.map((c: ChipState) => c.chip);
    expect(chips).toEqual(['WILDCARD', 'FREE_HIT', 'BENCH_BOOST', 'TRIPLE_CAPTAIN']);
  });

  it('plays one chip per gameweek and lets the manager cancel it before the deadline', async () => {
    const on = await request(app).post('/api/fantasy/chips').set(auth()).send({ chip: 'BENCH_BOOST', active: true });
    expect(on.status).toBe(200);
    expect(on.body.find((c: ChipState) => c.chip === 'BENCH_BOOST').status).toBe('ACTIVE');
    expect(on.body.find((c: ChipState) => c.chip === 'TRIPLE_CAPTAIN').status).toBe('UNAVAILABLE');

    const second = await request(app).post('/api/fantasy/chips').set(auth()).send({ chip: 'TRIPLE_CAPTAIN', active: true });
    expect(second.status).toBe(409);

    const me = await request(app).get('/api/fantasy/me').set(auth());
    const owned = me.body.squad.map((s: { playerId: string }) => s.playerId);
    // The last squad player who can be swapped for someone at the same price or less.
    let swap: { outId: string; inId: string } | undefined;
    for (const s of [...me.body.squad].reverse()) {
      const candidate = await prisma.player.findFirst({ where: { position: s.player.position, id: { notIn: owned }, price: { lte: s.player.price } } });
      if (candidate) {
        swap = { outId: s.playerId, inId: candidate.id };
        break;
      }
    }
    expect(swap).toBeDefined();
    const wc = await request(app).post('/api/fantasy/transfers/preview').set(auth()).send({ transfers: [swap], useWildcard: true });
    expect(wc.body.issues.map((i: { code: string }) => i.code)).toContain('CHIP');

    const off = await request(app).post('/api/fantasy/chips').set(auth()).send({ chip: 'BENCH_BOOST', active: false });
    expect(off.status).toBe(200);
    expect(off.body.every((c: ChipState) => c.status === 'AVAILABLE')).toBe(true);
  });
});
