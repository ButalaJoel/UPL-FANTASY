import { FINISHED_STATUSES, LIVE_STATUSES, type MatchStatus } from '@kiwanja/core';
import { prisma } from '../db.js';

/** What WhatsApp, Facebook and X show under a shared link. They don't run the app, so the server fills it in. */
export interface Preview {
  title: string;
  description: string;
  image?: string | null;
}

const SITE = 'https://upl-fantasy.onrender.com';
const DEFAULT: Preview = { title: 'UPL Fantasy', description: 'Fantasy football, live scores, news and stats for the Uganda Premier League.' };

export async function previewFor(path: string): Promise<Preview> {
  const [, section, raw] = path.split('/');
  let id: string;
  try {
    id = decodeURIComponent(raw ?? '');
  } catch {
    return DEFAULT;
  }
  if (section === 'news' && id) {
    const a = await prisma.newsArticle.findFirst({ where: { slug: id, status: 'PUBLISHED', publishedAt: { lte: new Date() } }, select: { title: true, summary: true, coverImageUrl: true } });
    if (a) return { title: a.title, description: a.summary || DEFAULT.description, image: a.coverImageUrl };
  }
  if (section === 'match' && id) {
    const f = await prisma.fixture.findUnique({ where: { id }, include: { homeClub: true, awayClub: true, gameweek: true } });
    if (f) {
      const s = f.status as MatchStatus;
      const live = LIVE_STATUSES.includes(s);
      const day = f.kickoffAt.toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kampala' });
      return {
        title: live || FINISHED_STATUSES.includes(s) ? `${f.homeClub.name} ${f.homeScore}-${f.awayScore} ${f.awayClub.name}` : `${f.homeClub.name} v ${f.awayClub.name}`,
        description: [live ? 'Live now' : FINISHED_STATUSES.includes(s) ? 'Full-time' : `${day} (EAT)`, f.gameweek?.name, f.venue].filter(Boolean).join(' · '),
      };
    }
  }
  if (section === 'clubs' && id) {
    const c = await prisma.club.findUnique({ where: { id }, select: { name: true } });
    if (c) return { title: c.name, description: `News, fixtures, results, squad and stats for ${c.name}.` };
  }
  if (section === 'players' && id) {
    const p = await prisma.player.findUnique({ where: { id }, include: { club: { select: { name: true } } } });
    if (p) return { title: `${p.firstName} ${p.lastName}`.trim(), description: `${p.club.name}. Stats, form and fantasy points.` };
  }
  if (section === 'team-of-the-week') return { title: 'Pick your UPL Team of the Week', description: 'Choose your best eleven of the gameweek and see who the fans voted for.' };
  if (section === 'table') return { title: 'UPL table', description: 'The StarTimes Uganda Premier League table, updated with every result.' };
  if (section === 'leagues' && id === 'join') return { title: 'Join my UPL Fantasy league', description: 'Pick your team and play against me on UPL Fantasy.' };
  return DEFAULT;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function withPreview(html: string, p: Preview, path: string) {
  const image = !p.image ? `${SITE}/brand/league-logo.png` : p.image.startsWith('/') ? `${SITE}${p.image}` : p.image;
  const tag = (k: string, v: string) => `<meta property="${k}" content="${esc(v)}" />`;
  const head = [
    `<meta name="description" content="${esc(p.description)}" />`,
    tag('og:site_name', 'UPL Fantasy'),
    tag('og:type', path.startsWith('/news/') ? 'article' : 'website'),
    tag('og:title', p.title),
    tag('og:description', p.description),
    tag('og:image', image),
    tag('og:url', `${SITE}${path}`),
    `<meta name="twitter:card" content="${p.image ? 'summary_large_image' : 'summary'}" />`,
  ].join('\n    ');
  // Functions, not strings: a "$&" in a headline must not be read as a replacement pattern.
  return html.replace('</head>', () => `  ${head}\n  </head>`);
}

/** The web app's page with the right preview. If anything goes wrong the plain page is served. */
export async function renderShell(html: string, path: string) {
  try {
    return withPreview(html, await previewFor(path), path);
  } catch (e) {
    console.error('share preview failed', e);
    return html;
  }
}
