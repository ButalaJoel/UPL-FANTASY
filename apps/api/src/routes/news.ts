import { Router } from 'express';
import { NEWS_CATEGORIES } from '@kiwanja/core';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { ah, notFound } from '../lib/http.js';
import { authorSelect, toSummary } from '../services/news.js';

/** Public news feed: what fans read in the app. Only published articles are visible. */
export const newsRouter = Router();

const live = (): Prisma.NewsArticleWhereInput => ({ status: 'PUBLISHED', publishedAt: { lte: new Date() } });

/** Pictures uploaded in Data Ops. They never change once uploaded, so browsers may cache them for good. */
newsRouter.get(
  '/images/:id',
  ah(async (req, res) => {
    const img = await prisma.newsImage.findUnique({ where: { id: req.params.id } });
    if (!img) throw notFound('Image');
    res.setHeader('Content-Type', img.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    // The Expo web preview runs on another address, so allow other sites to show the picture.
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(Buffer.from(img.data));
  }),
);

/** The story carousel along the top: newest stories first. */
newsRouter.get(
  '/stories',
  ah(async (_req, res) => {
    const rows = await prisma.newsArticle.findMany({ where: { ...live(), isStory: true }, orderBy: { publishedAt: 'desc' }, take: 15, include: { author: authorSelect } });
    res.json(rows.map(toSummary));
  }),
);

/** The feed: optional ?category=, ?club=, ?video=1 (only articles with a video), ?limit= (max 50) and ?before= (ISO date, for "load more"). */
newsRouter.get(
  '/',
  ah(async (req, res) => {
    const category = NEWS_CATEGORIES.find((c) => c === req.query.category);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const club = typeof req.query.club === 'string' && req.query.club ? req.query.club : null;
    const before = req.query.before ? new Date(String(req.query.before)) : null;
    const video = req.query.video === '1';
    const where: Prisma.NewsArticleWhereInput = {
      ...live(),
      ...(video ? { videoUrl: { not: null } } : {}),
      ...(category ? { category } : {}),
      ...(club ? { clubIds: { has: club } } : {}),
      ...(before && !Number.isNaN(before.getTime()) ? { publishedAt: { lt: before } } : {}),
    };
    const rows = await prisma.newsArticle.findMany({ where, orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }], take: limit + 1, include: { author: authorSelect } });
    const items = rows.slice(0, limit).map(toSummary);
    // The pinned article leads the first page of the unfiltered feed.
    const featured = !category && !club && !before && !video ? await prisma.newsArticle.findFirst({ where: { ...live(), featured: true }, orderBy: { publishedAt: 'desc' }, include: { author: authorSelect } }) : null;
    res.json({
      featured: featured ? toSummary(featured) : items[0] ?? null,
      items,
      nextBefore: rows.length > limit ? items[items.length - 1].publishedAt : null,
      categories: NEWS_CATEGORIES,
    });
  }),
);

/** One article with its body, plus a few more to read next. */
newsRouter.get(
  '/:slug',
  ah(async (req, res) => {
    const a = await prisma.newsArticle.findFirst({ where: { ...live(), OR: [{ slug: req.params.slug }, { id: req.params.slug }] }, include: { author: authorSelect } });
    if (!a) throw notFound('Article');
    const more = await prisma.newsArticle.findMany({ where: { ...live(), id: { not: a.id } }, orderBy: [{ publishedAt: 'desc' }], take: 6, include: { author: authorSelect } });
    // Same section first, then the latest.
    more.sort((x, y) => Number(y.category === a.category) - Number(x.category === a.category));
    res.json({ ...toSummary(a), body: a.body, more: more.slice(0, 4).map(toSummary) });
  }),
);
