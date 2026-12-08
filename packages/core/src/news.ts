import { z } from 'zod';

/** Sections of the news feed. The first ones mirror the Premier League app's regular features. */
export const NEWS_CATEGORIES = ['News', 'Player of the Week', 'Team of the Week', 'Match Report', 'Preview', 'Transfers', 'Fantasy Tips', 'Interview', 'Club News', 'FUFA'] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

/** A picture URL: either one uploaded to this server (/api/news/images/...) or a full https link. */
const imageUrl = z
  .string()
  .max(500)
  .refine((s) => s.startsWith('/api/news/images/') || /^https:\/\/\S+$/.test(s), 'Use an uploaded image or an https:// link');

export const newsArticleSchema = z.object({
  title: z.string().trim().min(3, 'Give the article a title').max(140),
  summary: z.string().trim().max(300).optional().nullable(),
  body: z.string().max(40_000).default(''),
  category: z.enum(NEWS_CATEGORIES).default('News'),
  coverImageUrl: imageUrl.optional().nullable(),
  /** Shown as a circle in the story carousel at the top of the feed. */
  isStory: z.boolean().default(false),
  /** Short caption under the story circle, e.g. "OKELLO WINS 🌟". Falls back to the title. */
  storyLabel: z.string().trim().max(40).optional().nullable(),
  /** Pinned to the big slot at the top of the feed. */
  featured: z.boolean().default(false),
  /** Clubs the article is about. */
  clubIds: z.array(z.string().max(40)).max(18).default([]),
});
export type NewsArticleInput = z.infer<typeof newsArticleSchema>;

/**
 * Article bodies are plain text with three light extras, so writers need no HTML:
 *   a blank line starts a new paragraph,
 *   "## Heading" makes a sub-heading,
 *   "![caption](url)" on its own line places a picture.
 */
export type NewsBlock = { type: 'p'; text: string } | { type: 'h'; text: string } | { type: 'img'; url: string; caption: string };

export function parseNewsBody(body: string): NewsBlock[] {
  const blocks: NewsBlock[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: 'p', text: para.join(' ').trim() });
    para = [];
  };
  for (const raw of body.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    const img = /^!\[([^\]]*)\]\((\S+)\)$/.exec(line);
    if (!line) flush();
    else if (line.startsWith('## ')) {
      flush();
      blocks.push({ type: 'h', text: line.slice(3).trim() });
    } else if (img) {
      flush();
      blocks.push({ type: 'img', url: img[2], caption: img[1].trim() });
    } else para.push(line);
  }
  flush();
  return blocks.filter((b) => b.type !== 'p' || b.text);
}

/** URL-safe slug from a title, e.g. "Okello wins Player of the Week!" -> "okello-wins-player-of-the-week". */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['\u2018\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'article';

/** Rough reading time in minutes (200 words a minute, at least 1). */
export const readingMinutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200));
