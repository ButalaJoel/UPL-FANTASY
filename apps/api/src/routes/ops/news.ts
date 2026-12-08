import { Router } from 'express';
import { newsArticleSchema, POSITIONS, type Position } from '@kiwanja/core';
import { z } from 'zod';
import { prisma } from '../../db.js';
import { audit } from '../../lib/audit.js';
import { requirePermission } from '../../lib/auth.js';
import { ah, badRequest, notFound, parse } from '../../lib/http.js';
import { currentSeason } from '../../lib/settings.js';
import { authorSelect, toSummary, uniqueSlug } from '../../services/news.js';
import { dismissSourceUrl, getImportSettings, NEWS_SOURCES, runNewsImport, saveImportSettings } from '../../services/newsImport.js';

/** Writing and publishing news in Data Ops. */
export const newsAdminRouter = Router();
newsAdminRouter.use(requirePermission('news.manage'));

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 1_500_000;

/** Upload a picture as a data URL ("data:image/jpeg;base64,..."). Returns the URL to use in an article. */
newsAdminRouter.post(
  '/images',
  ah(async (req, res) => {
    const { dataUrl } = parse(z.object({ dataUrl: z.string().max(2_100_000) }), req.body);
    const m = /^data:(image\/[a-z+]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m || !IMAGE_TYPES.includes(m[1])) throw badRequest('Upload a JPEG, PNG, WebP or GIF picture');
    const data = Buffer.from(m[2], 'base64');
    if (data.length > MAX_IMAGE_BYTES) throw badRequest('That picture is too big. Use one under 1.5 MB.');
    const img = await prisma.newsImage.create({ data: { mimeType: m[1], data, bytes: data.length, uploadedById: req.user!.id } });
    res.status(201).json({ id: img.id, url: `/api/news/images/${img.id}`, bytes: img.bytes });
  }),
);

/** Automatic import from upl.co.ug and fufa.co.ug: settings, last result and sources. */
newsAdminRouter.get(
  '/import',
  ah(async (_req, res) => {
    const { dismissed, ...s } = await getImportSettings();
    res.json({ ...s, dismissedCount: dismissed.length, available: NEWS_SOURCES.map(({ key, name, site }) => ({ key, name, site })) });
  }),
);

newsAdminRouter.put(
  '/import',
  ah(async (req, res) => {
    const body = parse(z.object({ enabled: z.boolean(), autoPublish: z.boolean(), sources: z.object({ upl: z.boolean(), fufa: z.boolean() }) }), req.body);
    const { dismissed, ...s } = await saveImportSettings(body, req.user!.id);
    await audit(req.user!.id, 'news.import.settings', 'app_setting', 'newsImport', body);
    res.json({ ...s, dismissedCount: dismissed.length, available: NEWS_SOURCES.map(({ key, name, site }) => ({ key, name, site })) });
  }),
);

/** Check the websites now instead of waiting for the next automatic run. */
newsAdminRouter.post(
  '/import/run',
  ah(async (req, res) => {
    const results = await runNewsImport({ force: true });
    await audit(req.user!.id, 'news.import.run', 'system', null, results);
    res.json({ results });
  }),
);

/** Every article, drafts included, newest first. */
newsAdminRouter.get(
  '/',
  ah(async (_req, res) => {
    const rows = await prisma.newsArticle.findMany({ orderBy: [{ updatedAt: 'desc' }], include: { author: authorSelect } });
    res.json(rows.map(toSummary));
  }),
);

newsAdminRouter.get(
  '/:id',
  ah(async (req, res) => {
    const a = await prisma.newsArticle.findUnique({ where: { id: req.params.id }, include: { author: authorSelect } });
    if (!a) throw notFound('Article');
    res.json({ ...toSummary(a), body: a.body });
  }),
);

const writeSchema = newsArticleSchema.extend({ publish: z.boolean().optional() });

/** Only one article is pinned at a time: pinning one unpins the rest. */
const unpinOthers = (id: string) => prisma.newsArticle.updateMany({ where: { featured: true, id: { not: id } }, data: { featured: false } });

newsAdminRouter.post(
  '/',
  ah(async (req, res) => {
    const { publish, ...body } = parse(writeSchema, req.body);
    const a = await prisma.newsArticle.create({
      data: { ...body, slug: await uniqueSlug(body.title), authorId: req.user!.id, ...(publish ? { status: 'PUBLISHED', publishedAt: new Date() } : {}) },
      include: { author: authorSelect },
    });
    if (a.featured) await unpinOthers(a.id);
    await audit(req.user!.id, publish ? 'news.publish' : 'news.create', 'news_article', a.id, { title: a.title });
    res.status(201).json({ ...toSummary(a), body: a.body });
  }),
);

newsAdminRouter.put(
  '/:id',
  ah(async (req, res) => {
    const { publish, ...body } = parse(writeSchema, req.body);
    const before = await prisma.newsArticle.findUnique({ where: { id: req.params.id } });
    if (!before) throw notFound('Article');
    // The link stays the same once published, so shared links keep working.
    const slug = before.status === 'PUBLISHED' ? before.slug : await uniqueSlug(body.title, before.id);
    const a = await prisma.newsArticle.update({
      where: { id: before.id },
      data: {
        ...body,
        slug,
        ...(publish === true && before.status !== 'PUBLISHED' ? { status: 'PUBLISHED', publishedAt: new Date() } : {}),
        ...(publish === false ? { status: 'DRAFT' } : {}),
      },
      include: { author: authorSelect },
    });
    if (a.featured) await unpinOthers(a.id);
    await audit(req.user!.id, publish === true ? 'news.publish' : publish === false ? 'news.unpublish' : 'news.update', 'news_article', a.id, { title: a.title });
    res.json({ ...toSummary(a), body: a.body });
  }),
);

newsAdminRouter.delete(
  '/:id',
  ah(async (req, res) => {
    const a = await prisma.newsArticle.delete({ where: { id: req.params.id } });
    // A deleted imported story stays deleted: the importer skips its link from now on.
    if (a.sourceUrl) await dismissSourceUrl(a.sourceUrl);
    await audit(req.user!.id, 'news.delete', 'news_article', a.id, { title: a.title });
    res.json({ ok: true });
  }),
);

/**
 * Draft a "Team of the Week" or "Player of the Week" article from a gameweek's fantasy points.
 * The draft is never published automatically: an admin checks it, adds a picture and publishes.
 */
newsAdminRouter.post(
  '/generate',
  ah(async (req, res) => {
    const { kind, gameweek } = parse(z.object({ kind: z.enum(['TEAM_OF_THE_WEEK', 'PLAYER_OF_THE_WEEK']), gameweek: z.number().int().positive().optional() }), req.body);
    const season = await currentSeason();
    const gw = gameweek
      ? await prisma.gameweek.findUnique({ where: { seasonId_number: { seasonId: season.id, number: gameweek } } })
      : await prisma.gameweek.findFirst({ where: { seasonId: season.id, points: { some: {} } }, orderBy: { number: 'desc' } });
    if (!gw) throw badRequest('No gameweek has fantasy points yet. Publish a match first.');

    const rows = await prisma.playerFixturePoints.findMany({ where: { gameweekId: gw.id }, include: { player: { include: { club: { select: { name: true } } } } } });
    const useConfirmed = rows.some((r) => r.confirmedPoints !== 0);
    const byPlayer = new Map<string, { name: string; club: string; position: Position; points: number; minutes: number }>();
    for (const r of rows) {
      const e = byPlayer.get(r.playerId) ?? { name: `${r.player.firstName} ${r.player.lastName}`.trim(), club: r.player.club.name, position: r.player.position as Position, points: 0, minutes: 0 };
      e.points += useConfirmed ? r.confirmedPoints : r.provisionalPoints;
      e.minutes += r.minutes;
      byPlayer.set(r.playerId, e);
    }
    const ranked = [...byPlayer.values()].filter((p) => p.minutes > 0).sort((a, b) => b.points - a.points || b.minutes - a.minutes || a.name.localeCompare(b.name));
    if (!ranked.length) throw badRequest(`${gw.name} has no player points yet.`);
    const note = useConfirmed ? '' : '\n\n(Based on provisional points: some match events are not verified yet.)';

    let data: { title: string; summary: string; body: string; category: 'Team of the Week' | 'Player of the Week'; storyLabel: string };
    if (kind === 'PLAYER_OF_THE_WEEK') {
      const p = ranked[0];
      data = {
        title: `${p.name} is the ${gw.name} Player of the Week`,
        summary: `${p.points} fantasy points for the ${p.club} ${positionWord(p.position)}.`,
        body: `${p.name} of ${p.club} scored ${p.points} fantasy points in ${gw.name}, more than any other player in the league.\n\n## The rest of the top five\n\n${ranked
          .slice(1, 5)
          .map((r, i) => `${i + 2}. ${r.name} (${r.club}), ${r.points} pts`)
          .join('\n\n')}${note}`,
        category: 'Player of the Week',
        storyLabel: `${p.name.split(' ').slice(-1)[0].toUpperCase()} WINS 🌟`,
      };
    } else {
      const xi = bestEleven(ranked);
      const total = xi.reduce((s, p) => s + p.points, 0);
      const formation = (['DEF', 'MID', 'FWD'] as const).map((pos) => xi.filter((p) => p.position === pos).length).join('-');
      data = {
        title: `${gw.name} Team of the Week`,
        summary: `The highest-scoring XI of the week, in a ${formation}, earned ${total} points.`,
        body: `The best eleven players of ${gw.name} by fantasy points, in a ${formation} formation, earned ${total} points between them.\n\n${POSITIONS.map(
          (pos) => `## ${positionWord(pos, true)}\n\n${xi.filter((p) => p.position === pos).map((p) => `${p.name} (${p.club}), ${p.points} pts`).join('\n\n')}`,
        ).join('\n\n')}${note}`,
        category: 'Team of the Week',
        storyLabel: 'Team of the Week 🤩',
      };
    }
    const a = await prisma.newsArticle.create({ data: { ...data, slug: await uniqueSlug(data.title), isStory: true, authorId: req.user!.id }, include: { author: authorSelect } });
    await audit(req.user!.id, 'news.generate', 'news_article', a.id, { kind, gameweek: gw.number });
    res.status(201).json({ ...toSummary(a), body: a.body });
  }),
);

function positionWord(p: Position, plural = false) {
  const w = { GK: 'goalkeeper', DEF: 'defender', MID: 'midfielder', FWD: 'forward' }[p];
  return plural ? w[0].toUpperCase() + w.slice(1) + 's' : w;
}

/** One goalkeeper and the ten best outfielders in a legal shape (3-5 DEF, 2-5 MID, 1-3 FWD). */
export function bestEleven<T extends { position: Position; points: number }>(ranked: T[]): T[] {
  const min = { GK: 1, DEF: 3, MID: 2, FWD: 1 } as const;
  const max = { GK: 1, DEF: 5, MID: 5, FWD: 3 } as const;
  const xi: T[] = [];
  const count = (pos: Position) => xi.filter((p) => p.position === pos).length;
  for (const pos of POSITIONS) for (const p of ranked.filter((r) => r.position === pos).slice(0, min[pos])) xi.push(p);
  for (const p of ranked) {
    if (xi.length >= 11) break;
    if (!xi.includes(p) && count(p.position) < max[p.position]) xi.push(p);
  }
  return xi.sort((a, b) => POSITIONS.indexOf(a.position) - POSITIONS.indexOf(b.position) || b.points - a.points);
}
