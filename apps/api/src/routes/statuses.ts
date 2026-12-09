import { Router } from 'express';
import { statusSchema } from '@kiwanja/core';
import type { Status } from '@prisma/client';
import { prisma } from '../db.js';
import { audit } from '../lib/audit.js';
import { requirePermission } from '../lib/auth.js';
import { ah, notFound, parse } from '../lib/http.js';

const clubLite = { id: true, name: true, shortName: true, primaryColor: true, secondaryColor: true, origin: true } as const;
type ClubLite = { id: string; name: string; shortName: string; primaryColor: string; secondaryColor: string; origin: string };

const toItem = (s: Status) => ({ id: s.id, kind: s.kind, text: s.text, mediaUrl: s.mediaUrl, background: s.background, linkUrl: s.linkUrl, createdAt: s.createdAt, expiresAt: s.expiresAt });

/**
 * Statuses for the top of the News tab, grouped into one circle per poster:
 * the league first, then clubs with the newest status first. Expired statuses are left out.
 */
export const statusRouter = Router();
statusRouter.get(
  '/',
  ah(async (_req, res) => {
    const rows = await prisma.status.findMany({ where: { expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'asc' }, include: { club: { select: clubLite } } });
    const groups = new Map<string, { id: string; name: string; club: ClubLite | null; latestAt: Date; items: ReturnType<typeof toItem>[] }>();
    for (const r of rows) {
      const key = r.clubId ?? 'league';
      const g = groups.get(key) ?? { id: key, name: r.club?.name ?? 'UPL', club: r.club ?? null, latestAt: r.createdAt, items: [] };
      g.items.push(toItem(r));
      g.latestAt = r.createdAt;
      groups.set(key, g);
    }
    const list = [...groups.values()].sort((a, b) => Number(b.id === 'league') - Number(a.id === 'league') || b.latestAt.getTime() - a.latestAt.getTime());
    res.json({ groups: list });
  }),
);

/** Posting statuses in Data Ops (same permission as writing news). */
export const statusAdminRouter = Router();
statusAdminRouter.use(requirePermission('news.manage'));

statusAdminRouter.get(
  '/',
  ah(async (_req, res) => {
    const rows = await prisma.status.findMany({ orderBy: { createdAt: 'desc' }, take: 60, include: { club: { select: clubLite }, author: { select: { displayName: true } } } });
    res.json(rows.map((r) => ({ ...toItem(r), club: r.club, author: r.author?.displayName ?? null, live: r.expiresAt > new Date() })));
  }),
);

statusAdminRouter.post(
  '/',
  ah(async (req, res) => {
    const { hours, ...body } = parse(statusSchema, req.body);
    const s = await prisma.status.create({
      data: {
        kind: body.kind,
        text: body.text || null,
        mediaUrl: body.kind === 'TEXT' ? null : body.mediaUrl || null,
        background: body.kind === 'TEXT' ? body.background ?? '#0E65AC' : null,
        clubId: body.clubId || null,
        linkUrl: body.linkUrl || null,
        authorId: req.user!.id,
        expiresAt: new Date(Date.now() + hours * 3600_000),
      },
    });
    await audit(req.user!.id, 'status.create', 'status', s.id, { kind: s.kind });
    res.status(201).json(toItem(s));
  }),
);

statusAdminRouter.delete(
  '/:id',
  ah(async (req, res) => {
    const s = await prisma.status.findUnique({ where: { id: req.params.id } });
    if (!s) throw notFound('Status');
    await prisma.status.delete({ where: { id: s.id } });
    await audit(req.user!.id, 'status.delete', 'status', s.id, {});
    res.json({ ok: true });
  }),
);
