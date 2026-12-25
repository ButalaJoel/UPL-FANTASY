import { FINISHED_STATUSES } from '@kiwanja/core';
import { prisma } from '../db.js';
import { notFound } from '../lib/http.js';
import { leagueTable } from '../routes/public.js';
import { authorSelect, toSummary } from './news.js';

const clubLite = { id: true, name: true, shortName: true, primaryColor: true, secondaryColor: true, origin: true } as const;
const include = { homeClub: { select: clubLite }, awayClub: { select: clubLite }, gameweek: { select: { id: true, number: true, name: true } } } as const;

/** Everything around a match that isn't the match itself. Loaded once, unlike the live match state. */
export async function matchContext(fixtureId: string) {
  const f = await prisma.fixture.findUnique({ where: { id: fixtureId }, select: { id: true, seasonId: true, kickoffAt: true, homeClubId: true, awayClubId: true } });
  if (!f) throw notFound('Fixture');
  const over = { status: { in: [...FINISHED_STATUSES] }, id: { not: f.id } };
  const formOf = (clubId: string) =>
    prisma.fixture.findMany({ where: { ...over, seasonId: f.seasonId, kickoffAt: { lt: f.kickoffAt }, OR: [{ homeClubId: clubId }, { awayClubId: clubId }] }, include, orderBy: { kickoffAt: 'desc' }, take: 5 });
  const [table, homeForm, awayForm, headToHead, squad, news] = await Promise.all([
    leagueTable(f.seasonId),
    formOf(f.homeClubId),
    formOf(f.awayClubId),
    prisma.fixture.findMany({
      where: { ...over, OR: [{ homeClubId: f.homeClubId, awayClubId: f.awayClubId }, { homeClubId: f.awayClubId, awayClubId: f.homeClubId }] },
      include,
      orderBy: { kickoffAt: 'desc' },
      take: 5,
    }),
    prisma.player.findMany({ where: { active: true, clubId: { in: [f.homeClubId, f.awayClubId] } }, select: { id: true, firstName: true, lastName: true, position: true, clubId: true, seasonStats: true } }),
    prisma.newsArticle.findMany({
      where: { status: 'PUBLISHED', publishedAt: { lte: new Date(), gte: new Date(f.kickoffAt.getTime() - 7 * 86400_000) }, clubIds: { hasSome: [f.homeClubId, f.awayClubId] } },
      orderBy: { publishedAt: 'desc' },
      take: 20,
      include: { author: authorSelect },
    }),
  ]);
  const toWatch = (clubId: string) =>
    squad
      .filter((p) => p.clubId === clubId)
      .map((p) => {
        const s = (p.seasonStats ?? {}) as { goals?: number; assists?: number };
        return { id: p.id, firstName: p.firstName, lastName: p.lastName, position: p.position, goals: s.goals ?? 0, assists: s.assists ?? 0 };
      })
      .filter((p) => p.goals + p.assists > 0)
      .sort((a, b) => b.goals * 3 + b.assists * 2 - (a.goals * 3 + a.assists * 2))
      .slice(0, 3);
  // Stories that name both clubs are about this match, so they lead.
  const both = (ids: string[]) => Number(ids.includes(f.homeClubId) && ids.includes(f.awayClubId));
  return {
    clubs: table.length,
    home: { standing: table.find((r) => r.clubId === f.homeClubId) ?? null, form: homeForm.reverse(), toWatch: toWatch(f.homeClubId) },
    away: { standing: table.find((r) => r.clubId === f.awayClubId) ?? null, form: awayForm.reverse(), toWatch: toWatch(f.awayClubId) },
    headToHead,
    news: news.sort((a, b) => both(b.clubIds) - both(a.clubIds)).slice(0, 4).map(toSummary),
  };
}
