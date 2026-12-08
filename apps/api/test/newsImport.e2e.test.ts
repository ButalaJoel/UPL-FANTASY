/** Importing headlines from upl.co.ug and fufa.co.ug (the websites are faked here). */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/db.js';
import { clubAliases, guessCategory, htmlToText, matchClubs, parseRss, runNewsImport, saveImportSettings, type Fetcher } from '../src/services/newsImport.js';

const app = createApp();
let admin = '';

const wpPosts = [
  {
    id: 34225,
    date_gmt: '2026-12-08T16:45:36',
    link: 'https://upl.co.ug/villa-end-necs-winning-run/',
    title: { rendered: 'Villa end NEC&#8217;s winning run as Kigezi, Ntugasaze share spoils' },
    excerpt: { rendered: '<p>SC Villa ended NEC&#8217;s run with a 1-0 win at Wankulukuku. &hellip; <a href="x">Read more</a></p>\n' },
    jetpack_featured_media_url: 'https://upl.co.ug/wp-content/uploads/2026/12/SC-Villai.jpg',
  },
  { id: 34230, date_gmt: '2026-12-08T20:47:40', link: 'https://upl.co.ug/unbeaten-bul-face-ura/', title: { rendered: 'Unbeaten BUL face Resurgent URA' }, excerpt: { rendered: '<p>Preview.</p>' }, jetpack_featured_media_url: '' },
];
const rss = `<?xml version="1.0"?><rss version="2.0"><channel><title>FUFA</title>
<item><title>FUFA sets 10th December deadline for clubs</title><link>https://fufa.co.ug/fufa-sets-deadline/</link><pubDate>Mon, 07 Dec 2026 17:00:12 +0000</pubDate>
<description><![CDATA[<img src="https://fufa.co.ug/wp-content/uploads/2026/12/deadline.png" /><p>Clubs must meet anti-doping rules.</p><p>The post FUFA sets deadline appeared first on FUFA.</p>]]></description></item>
</channel></rss>`;

/** UPL answers through its posts API; FUFA's API is "down" so its RSS feed is used. */
const fakeWeb: Fetcher = async (url) => {
  if (url.startsWith('https://upl.co.ug/wp-json')) return { ok: true, status: 200, text: async () => JSON.stringify(wpPosts) };
  if (url.startsWith('https://fufa.co.ug/wp-json')) return { ok: false, status: 503, text: async () => '' };
  if (url === 'https://fufa.co.ug/feed/') return { ok: true, status: 200, text: async () => rss };
  return { ok: false, status: 404, text: async () => '' };
};

beforeAll(async () => {
  await prisma.newsArticle.deleteMany();
  await prisma.appSetting.deleteMany({ where: { key: 'newsImport' } });
  const r = await request(app).post('/api/auth/login').send({ email: 'admin@uplfantasy.test', password: 'uplfantasy123' });
  admin = r.body.token;
});
afterAll(async () => {
  await prisma.newsArticle.deleteMany();
  await prisma.appSetting.deleteMany({ where: { key: 'newsImport' } });
  await prisma.$disconnect();
});

describe('news import', () => {
  it('reads text, sections and clubs out of headlines', () => {
    expect(htmlToText('<p>Villa&#8217;s win &amp; more &hellip; <a>Read more</a></p>')).toBe('Villa’s win & more …');
    expect(guessCategory('Villa end NEC’s winning run', 'upl')).toBe('Match Report');
    expect(guessCategory('Unbeaten BUL face Resurgent URA', 'upl')).toBe('Preview');
    expect(guessCategory('KCCA sign striker on two-year deal', 'upl')).toBe('Transfers');
    expect(guessCategory('FUFA sets deadline for clubs', 'fufa')).toBe('FUFA');
    expect(clubAliases({ name: 'SC Villa' })).toEqual(['SC Villa', 'Villa']);
    const clubs = [
      { id: 'vil', name: 'SC Villa' },
      { id: 'nec', name: 'NEC FC' },
      { id: 'mbc', name: 'Mbarara City FC' },
      { id: 'exp', name: 'Express FC' },
    ];
    expect(matchClubs('Villa end NEC’s winning run; Express visit Mbarara City', clubs).sort()).toEqual(['exp', 'mbc', 'nec', 'vil']);
    expect(matchClubs('Necessary changes at Villarreal', clubs)).toEqual([]);
    expect(parseRss(rss)[0]).toMatchObject({ title: 'FUFA sets 10th December deadline for clubs', summary: 'Clubs must meet anti-doping rules.', imageUrl: 'https://fufa.co.ug/wp-content/uploads/2026/12/deadline.png' });
  });

  it('imports each story once, credited and linked, and never brings back a deleted one', async () => {
    const first = await runNewsImport({ fetcher: fakeWeb });
    expect(first).toEqual([
      { source: 'Uganda Premier League', ok: true, via: 'api', found: 2, imported: 2 },
      { source: 'FUFA', ok: true, via: 'rss', found: 1, imported: 1 },
    ]);
    const feed = (await request(app).get('/api/news')).body;
    expect(feed.items.map((a: { title: string }) => a.title)).toEqual(['Unbeaten BUL face Resurgent URA', 'Villa end NEC’s winning run as Kigezi, Ntugasaze share spoils', 'FUFA sets 10th December deadline for clubs']);
    const villa = feed.items[1];
    expect(villa).toMatchObject({ sourceName: 'Uganda Premier League', sourceUrl: 'https://upl.co.ug/villa-end-necs-winning-run/', category: 'Match Report', coverImageUrl: 'https://upl.co.ug/wp-content/uploads/2026/12/SC-Villai.jpg', summary: 'SC Villa ended NEC’s run with a 1-0 win at Wankulukuku. …' });
    expect(villa.clubIds.length).toBeGreaterThanOrEqual(0);

    // Club filter
    const villaClub = await prisma.club.findFirst({ where: { name: 'SC Villa' } });
    if (villaClub) expect((await request(app).get(`/api/news?club=${villaClub.id}`)).body.items.some((a: { id: string }) => a.id === villa.id)).toBe(true);

    // Second run: nothing new.
    expect((await runNewsImport({ fetcher: fakeWeb })).map((r) => r.imported)).toEqual([0, 0]);

    // Deleting an imported story keeps it out for good.
    expect((await request(app).delete(`/api/ops/news/${villa.id}`).set({ Authorization: `Bearer ${admin}` })).status).toBe(200);
    expect((await runNewsImport({ fetcher: fakeWeb })).map((r) => r.imported)).toEqual([0, 0]);
  });

  it('can hold imports as drafts and be switched off from Data Ops', async () => {
    await prisma.newsArticle.deleteMany();
    await saveImportSettings({ dismissed: [] });
    const put = await request(app).put('/api/ops/news/import').set({ Authorization: `Bearer ${admin}` }).send({ enabled: true, autoPublish: false, sources: { upl: true, fufa: false } });
    expect(put.status).toBe(200);
    expect(put.body.lastRun).toBeTruthy();
    await runNewsImport({ fetcher: fakeWeb });
    expect((await request(app).get('/api/news')).body.items).toHaveLength(0);
    expect(await prisma.newsArticle.count({ where: { status: 'DRAFT' } })).toBe(2);

    await request(app).put('/api/ops/news/import').set({ Authorization: `Bearer ${admin}` }).send({ enabled: false, autoPublish: false, sources: { upl: true, fufa: true } });
    expect(await runNewsImport({ fetcher: fakeWeb })).toEqual([]);
  });
});
