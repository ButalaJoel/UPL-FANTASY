import { prisma } from '../db.js';
import { dreamTeams } from './dreamTeam.js';

type SeasonRow = { id: string; name: string; isCurrent: boolean; endDate: Date };

/** A season is over once a newer one is current, or its last day has passed with every gameweek locked. */
async function isOver(s: SeasonRow) {
  if (!s.isCurrent) return true;
  if (s.endDate > new Date()) return false;
  return !(await prisma.gameweek.count({ where: { seasonId: s.id, status: { not: 'LOCKED' } } }));
}

/** Final top three, cup winners and Dream Team of one finished season. */
async function seasonSummary(s: SeasonRow) {
  const [managers, top, cups, dream] = await Promise.all([
    prisma.fantasyTeam.count({ where: { seasonId: s.id } }),
    prisma.fantasyTeam.findMany({ where: { seasonId: s.id }, orderBy: [{ totalPoints: 'desc' }, { createdAt: 'asc' }], take: 3, select: { id: true, name: true, totalPoints: true, user: { select: { displayName: true, avatarColor: true, avatarUrl: true } } } }),
    prisma.fantasyCup.findMany({ where: { seasonId: s.id, leagueId: null, status: 'FINISHED', winnerTeamId: { not: null } }, select: { id: true, name: true, winnerTeamId: true } }),
    dreamTeams(s.id),
  ]);
  const winners = new Map((await prisma.fantasyTeam.findMany({ where: { id: { in: cups.map((c) => c.winnerTeamId!) } }, select: { id: true, name: true, user: { select: { displayName: true } } } })).map((t) => [t.id, t]));
  return {
    id: s.id,
    name: s.name,
    managers,
    // Level on points shares the place, as in the league tables.
    podium: top.map((t) => ({ rank: 1 + top.filter((o) => o.totalPoints > t.totalPoints).length, teamName: t.name, manager: t.user, points: t.totalPoints })),
    cups: cups.flatMap((c) => {
      const w = winners.get(c.winnerTeamId!);
      return w ? [{ id: c.id, name: c.name, teamName: w.name, manager: w.user.displayName }] : [];
    }),
    dreamTeam: dream.overall,
  };
}

/** Fantasy seasons that have finished, and every season the signed-in manager has played. */
export async function pastSeasons(userId: string | null) {
  const seasons = await prisma.season.findMany({ where: { fantasyTeams: { some: {} } }, orderBy: { startDate: 'desc' }, select: { id: true, name: true, isCurrent: true, endDate: true } });
  const over = new Map(await Promise.all(seasons.map(async (s) => [s.id, await isOver(s)] as const)));
  const teams = userId ? await prisma.fantasyTeam.findMany({ where: { userId }, orderBy: { season: { startDate: 'desc' } }, select: { name: true, totalPoints: true, seasonId: true, season: { select: { name: true } } } }) : [];
  const [mine, finished] = await Promise.all([
    Promise.all(
      teams.map(async (t) => {
        const [ahead, managers] = await Promise.all([
          prisma.fantasyTeam.count({ where: { seasonId: t.seasonId, totalPoints: { gt: t.totalPoints } } }),
          prisma.fantasyTeam.count({ where: { seasonId: t.seasonId } }),
        ]);
        return { seasonId: t.seasonId, season: t.season.name, finished: over.get(t.seasonId) ?? false, teamName: t.name, points: t.totalPoints, rank: ahead + 1, managers };
      }),
    ),
    Promise.all(seasons.filter((s) => over.get(s.id)).map(seasonSummary)),
  ]);
  return { current: seasons.find((s) => !over.get(s.id))?.name ?? null, mine, seasons: finished };
}
