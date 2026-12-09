/**
 * Brings news from the official websites (upl.co.ug and fufa.co.ug) into the app.
 *
 * Both sites run WordPress, so each run reads their public posts API
 * (/wp-json/wp/v2/posts) and falls back to their RSS feed (/feed/) if that fails.
 * Only the headline, a short summary, the cover picture link and a link back to the
 * original story are kept: the full article stays on the source website. Every
 * imported article is credited to its source.
 */
import type { NewsCategory } from '@kiwanja/core';
import { prisma } from '../db.js';
import { uniqueSlug } from './news.js';

export interface NewsSource {
  key: 'upl' | 'fufa';
  name: string;
  site: string;
  api: string;
  rss: string;
}

export const NEWS_SOURCES: NewsSource[] = [
  { key: 'upl', name: 'Uganda Premier League', site: 'upl.co.ug', api: 'https://upl.co.ug/wp-json/wp/v2/posts', rss: 'https://upl.co.ug/feed/' },
  { key: 'fufa', name: 'FUFA', site: 'fufa.co.ug', api: 'https://fufa.co.ug/wp-json/wp/v2/posts', rss: 'https://fufa.co.ug/feed/' },
];

export interface ImportSettings {
  enabled: boolean;
  /** true: imported stories go live at once. false: they wait as drafts in Data Ops. */
  autoPublish: boolean;
  sources: Record<NewsSource['key'], boolean>;
  /** Links an admin deleted, so they are not imported again. */
  dismissed: string[];
  lastRun: { at: string; results: SourceResult[] } | null;
}
export interface SourceResult {
  source: string;
  ok: boolean;
  via?: 'api' | 'rss';
  found: number;
  imported: number;
  error?: string;
}

const SETTINGS_KEY = 'newsImport';
const DEFAULTS: ImportSettings = { enabled: true, autoPublish: true, sources: { upl: true, fufa: true }, dismissed: [], lastRun: null };

export async function getImportSettings(): Promise<ImportSettings> {
  const row = await prisma.appSetting.findUnique({ where: { key: SETTINGS_KEY } });
  const v = (row?.value ?? {}) as Partial<ImportSettings>;
  return { ...DEFAULTS, ...v, sources: { ...DEFAULTS.sources, ...(v.sources ?? {}) }, dismissed: v.dismissed ?? [] };
}

export async function saveImportSettings(patch: Partial<ImportSettings>, userId?: string) {
  const next = { ...(await getImportSettings()), ...patch };
  next.dismissed = next.dismissed.slice(-500);
  await prisma.appSetting.upsert({
    where: { key: SETTINGS_KEY },
    create: { key: SETTINGS_KEY, value: next as object, updatedById: userId ?? null },
    update: { value: next as object, updatedById: userId ?? null },
  });
  return next;
}

/** Remember a deleted imported story so the next run does not bring it back. */
export async function dismissSourceUrl(url: string) {
  const s = await getImportSettings();
  if (!s.dismissed.includes(url)) await saveImportSettings({ dismissed: [...s.dismissed, url] });
}

// ---------- reading the websites ----------

export interface FoundPost {
  url: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  publishedAt: Date;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };
export const decodeEntities = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });

/** Plain text from a bit of HTML: tags removed, entities decoded, WordPress "Read more" links dropped. */
export function htmlToText(html: string) {
  return decodeEntities(
    html
      .replace(/<!\[CDATA\[|\]\]>/g, '')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
      .replace(/<br\s*\/?>|<\/p>/gi, ' ')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*(\[(…|\.\.\.)\]|Continue reading.*|Read more.*|The post .* appeared first on .*)$/i, '')
    .trim();
}

/** Cut to about `max` characters at a word break. */
export const clip = (s: string, max = 280) => (s.length <= max ? s : `${s.slice(0, max).replace(/\s+\S*$/, '')}…`);

const httpsOnly = (u: string | null | undefined) => (u && /^https:\/\/\S+$/.test(u) && u.length <= 500 ? u : null);

/** WordPress posts API: /wp-json/wp/v2/posts. */
export function parseWordPress(json: unknown): FoundPost[] {
  if (!Array.isArray(json)) throw new Error('Unexpected reply from the posts API');
  return json
    .map((p: { link?: string; date_gmt?: string; title?: { rendered?: string }; excerpt?: { rendered?: string }; jetpack_featured_media_url?: string }) => ({
      url: String(p.link ?? ''),
      title: htmlToText(p.title?.rendered ?? ''),
      summary: clip(htmlToText(p.excerpt?.rendered ?? '')),
      imageUrl: httpsOnly(p.jetpack_featured_media_url),
      publishedAt: new Date(`${p.date_gmt ?? ''}Z`),
    }))
    .filter((p) => /^https:\/\//.test(p.url) && p.title && !Number.isNaN(p.publishedAt.getTime()));
}

/** RSS 2.0 (/feed/): the picture is the first <img> in the item. */
export function parseRss(xml: string): FoundPost[] {
  const tag = (item: string, name: string) => new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(item)?.[1] ?? '';
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
    .map(([, item]) => {
      const html = `${tag(item, 'description')} ${tag(item, 'content:encoded')}`.replace(/<!\[CDATA\[|\]\]>/g, '');
      const img = /<img[^>]+src=["']([^"']+)["']/i.exec(html)?.[1];
      return {
        url: htmlToText(tag(item, 'link')),
        title: htmlToText(tag(item, 'title')),
        summary: clip(htmlToText(tag(item, 'description'))),
        imageUrl: httpsOnly(img ? decodeEntities(img) : null),
        publishedAt: new Date(htmlToText(tag(item, 'pubDate'))),
      };
    })
    .filter((p) => /^https:\/\//.test(p.url) && p.title && !Number.isNaN(p.publishedAt.getTime()));
}

export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;
const defaultFetch: Fetcher = (url) => fetch(url, { headers: { 'User-Agent': 'UPLFantasyNews/1.0 (+https://upl-fantasy.onrender.com)', Accept: 'application/json, application/rss+xml, text/xml' }, signal: AbortSignal.timeout(20_000) });

export async function fetchSource(src: NewsSource, get: Fetcher = defaultFetch): Promise<{ via: 'api' | 'rss'; posts: FoundPost[] }> {
  try {
    const r = await get(`${src.api}?per_page=15&_fields=id,date_gmt,link,title,excerpt,jetpack_featured_media_url`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return { via: 'api', posts: parseWordPress(JSON.parse(await r.text())) };
  } catch (apiError) {
    const r = await get(src.rss);
    if (!r.ok) throw new Error(`posts API: ${(apiError as Error).message}; RSS: HTTP ${r.status}`);
    return { via: 'rss', posts: parseRss(await r.text()) };
  }
}

// ---------- sorting into sections and clubs ----------

export function guessCategory(title: string, source: NewsSource['key']): NewsCategory {
  const t = title.toLowerCase();
  if (/\b(sign|signs|signed|signing|joins|transfer|loan|unveil)/.test(t)) return 'Transfers';
  if (/\binterview|\bsays\b|\bspeaks\b|\bexclusive\b/.test(t)) return 'Interview';
  if (/\bplayer of the (week|month)|\bcoach of the month|\baward/.test(t)) return 'Player of the Week';
  if (/\b(preview|head-to-head|face|faces|host|hosts|visit|visits|showdown|clash|set to|ahead of|to meet)\b/.test(t)) return 'Preview';
  if (/\b(beat|beats|win|wins|won|edge|edges|draw|draws|held|hold|share spoils|thrash|stun|end|ends|sink|sinks|defeat|victory|crowned|lose|loses)\b/.test(t)) return 'Match Report';
  return source === 'fufa' ? 'FUFA' : 'News';
}

/** Words that identify each club in a headline, e.g. "SC Villa" -> "SC Villa", "Villa". */
export function clubAliases(c: { name: string }): string[] {
  const stripped = c.name.replace(/\b(FC|SC|F\.C\.)\b/g, '').replace(/\s+/g, ' ').trim();
  const first = stripped.split(' ')[0];
  return [...new Set([c.name, stripped, first.length >= 4 ? first : ''].filter((a) => a.length >= 3))];
}

export function matchClubs(text: string, clubs: { id: string; name: string }[]) {
  return clubs.filter((c) => clubAliases(c).some((a) => new RegExp(`(^|[^A-Za-z])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`, /[a-z]/.test(a) ? 'i' : '').test(text))).map((c) => c.id);
}

// ---------- the run ----------

let running: Promise<SourceResult[]> | null = null;

/** One import run over every switched-on source. Runs never overlap. */
export function runNewsImport(opts: { force?: boolean; fetcher?: Fetcher } = {}) {
  running ??= doImport(opts).finally(() => (running = null));
  return running;
}

async function doImport({ force, fetcher }: { force?: boolean; fetcher?: Fetcher }): Promise<SourceResult[]> {
  const settings = await getImportSettings();
  if (!settings.enabled && !force) return [];
  const clubs = await prisma.club.findMany({ select: { id: true, name: true } });
  const results: SourceResult[] = [];
  for (const src of NEWS_SOURCES.filter((s) => settings.sources[s.key])) {
    try {
      const { via, posts } = await fetchSource(src, fetcher);
      let imported = 0;
      for (const p of posts) {
        if (settings.dismissed.includes(p.url)) continue;
        if (await prisma.newsArticle.findUnique({ where: { sourceUrl: p.url }, select: { id: true } })) continue;
        await prisma.newsArticle.create({
          data: {
            slug: await uniqueSlug(p.title),
            title: p.title.slice(0, 140),
            summary: p.summary || null,
            body: '',
            category: guessCategory(p.title, src.key),
            coverImageUrl: p.imageUrl,
            clubIds: matchClubs(`${p.title} ${p.summary}`, clubs),
            sourceName: src.name,
            sourceUrl: p.url,
            status: settings.autoPublish ? 'PUBLISHED' : 'DRAFT',
            publishedAt: settings.autoPublish ? p.publishedAt : null,
          },
        });
        imported++;
      }
      results.push({ source: src.name, ok: true, via, found: posts.length, imported });
    } catch (e) {
      results.push({ source: src.name, ok: false, found: 0, imported: 0, error: (e as Error).message.slice(0, 200) });
    }
  }
  await saveImportSettings({ lastRun: { at: new Date().toISOString(), results } });
  console.log(`news-import: ${results.map((r) => (r.ok ? `${r.source} ${r.imported} new of ${r.found} (${r.via})` : `${r.source} failed: ${r.error}`)).join('; ')}`);
  return results;
}
