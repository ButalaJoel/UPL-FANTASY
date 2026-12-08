/** News: admins write and publish in Data Ops, fans only ever see published articles. */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { bestEleven } from '../src/routes/ops/news.js';

const app = createApp();
const tokens: Record<string, string> = {};
const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });
// A 1x1 transparent PNG.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

beforeAll(async () => {
  await prisma.newsArticle.deleteMany();
  for (const [who, email] of [
    ['admin', 'admin@uplfantasy.test'],
    ['analyst', 'analyst.a@uplfantasy.test'],
    ['fan', 'fan@uplfantasy.test'],
  ]) {
    const r = await request(app).post('/api/auth/login').send({ email, password: 'uplfantasy123' });
    expect(r.status).toBe(200);
    tokens[who] = r.body.token;
  }
});
afterAll(async () => {
  await prisma.newsArticle.deleteMany();
  await prisma.$disconnect();
});

describe('news', () => {
  it('only lets news admins write', async () => {
    expect((await request(app).post('/api/ops/news').set(auth('fan')).send({ title: 'Nope' })).status).toBe(403);
    expect((await request(app).post('/api/ops/news').set(auth('analyst')).send({ title: 'Nope' })).status).toBe(403);
    expect((await request(app).get('/api/ops/news')).status).toBe(401);
  });

  it('uploads a picture and serves it back', async () => {
    const up = await request(app).post('/api/ops/news/images').set(auth('admin')).send({ dataUrl: PNG });
    expect(up.status).toBe(201);
    expect(up.body.url).toMatch(/^\/api\/news\/images\//);
    const img = await request(app).get(up.body.url);
    expect(img.status).toBe(200);
    expect(img.headers['content-type']).toBe('image/png');
    const bad = await request(app).post('/api/ops/news/images').set(auth('admin')).send({ dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' });
    expect(bad.status).toBe(400);
  });

  it('keeps drafts hidden until published, then lists them as stories and articles', async () => {
    const draft = await request(app)
      .post('/api/ops/news')
      .set(auth('admin'))
      .send({ title: 'Okello wins Player of the Week!', summary: 'A hat-trick at Wankulukuku.', body: 'First paragraph.\n\n## Big moment\n\nSecond.', category: 'Player of the Week', isStory: true, storyLabel: 'OKELLO WINS 🌟' });
    expect(draft.status).toBe(201);
    expect(draft.body.slug).toBe('okello-wins-player-of-the-week');
    expect(draft.body.status).toBe('DRAFT');
    expect((await request(app).get('/api/news')).body.items).toHaveLength(0);
    expect((await request(app).get(`/api/news/${draft.body.slug}`)).status).toBe(404);

    const pub = await request(app).put(`/api/ops/news/${draft.body.id}`).set(auth('admin')).send({ ...draft.body, summary: 'A hat-trick.', publish: true });
    expect(pub.status).toBe(200);
    expect(pub.body.status).toBe('PUBLISHED');

    await request(app).post('/api/ops/news').set(auth('admin')).send({ title: 'Villa sign a new keeper', category: 'Transfers', body: 'Text.', publish: true, featured: true });

    const feed = await request(app).get('/api/news');
    expect(feed.body.items.map((a: { title: string }) => a.title)).toEqual(['Villa sign a new keeper', 'Okello wins Player of the Week!']);
    expect(feed.body.featured.title).toBe('Villa sign a new keeper');
    expect(feed.body.items[0].body).toBeUndefined();
    expect((await request(app).get('/api/news?category=Transfers')).body.items).toHaveLength(1);

    const stories = await request(app).get('/api/news/stories');
    expect(stories.body.map((s: { storyLabel: string }) => s.storyLabel)).toEqual(['OKELLO WINS 🌟']);

    const article = await request(app).get('/api/news/okello-wins-player-of-the-week');
    expect(article.body.body).toContain('## Big moment');
    expect(article.body.more).toHaveLength(1);

    // Renaming a published article keeps its link working.
    const renamed = await request(app).put(`/api/ops/news/${draft.body.id}`).set(auth('admin')).send({ ...pub.body, title: 'Okello is Player of the Week' });
    expect(renamed.body.slug).toBe('okello-wins-player-of-the-week');

    // Unpublish hides it again.
    await request(app).put(`/api/ops/news/${draft.body.id}`).set(auth('admin')).send({ ...renamed.body, publish: false });
    expect((await request(app).get('/api/news/stories')).body).toHaveLength(0);
  });

  it('picks a legal Team of the Week', () => {
    const p = (position: 'GK' | 'DEF' | 'MID' | 'FWD', points: number) => ({ position, points });
    const ranked = [p('FWD', 20), p('FWD', 18), p('FWD', 17), p('FWD', 16), p('MID', 15), p('MID', 14), p('MID', 13), p('MID', 12), p('MID', 11), p('MID', 10), p('DEF', 9), p('DEF', 8), p('DEF', 7), p('DEF', 6), p('GK', 5), p('GK', 4)].sort((a, b) => b.points - a.points);
    const xi = bestEleven(ranked);
    expect(xi).toHaveLength(11);
    const n = (pos: string) => xi.filter((x) => x.position === pos).length;
    expect([n('GK'), n('DEF'), n('MID'), n('FWD')]).toEqual([1, 3, 4, 3]);
  });
});
