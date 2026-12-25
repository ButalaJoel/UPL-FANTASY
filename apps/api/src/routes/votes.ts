import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../lib/auth.js';
import { ah, badRequest, parse } from '../lib/http.js';
import { currentSeason } from '../lib/settings.js';
import { saveTeamVote, teamPoll } from '../services/teamVote.js';

export const votesRouter = Router();

const SHORTLIST = 8;

/**
 * Player of the Week poll. The shortlist is the top players by fantasy points in the latest
 * gameweek that has points; fans get one vote each and can change it until the next gameweek scores.
 */
async function poll(userId?: string) {
  const season = await currentSeason();
  const gw = await prisma.gameweek.findFirst({ where: { seasonId: season.id, points: { some: { minutes: { gt: 0 } } } }, orderBy: { number: 'desc' } });
  if (!gw) return null;
  const rows = await prisma.playerFixturePoints.findMany({
    where: { gameweekId: gw.id, minutes: { gt: 0 } },
    include: { player: { include: { club: { select: { id: true, name: true, shortName: true, primaryColor: true, secondaryColor: true, origin: true } } } }, fixture: { select: { homeClubId: true, homeScore: true, awayScore: true, homeClub: { select: { shortName: true } }, awayClub: { select: { shortName: true } } } } },
  });
  const byPlayer = new Map<string, { player: (typeof rows)[number]['player']; points: number; match: string }>();
  for (const r of rows) {
    const e = byPlayer.get(r.playerId) ?? { player: r.player, points: 0, match: `${r.fixture.homeClub.shortName} ${r.fixture.homeScore}-${r.fixture.awayScore} ${r.fixture.awayClub.shortName}` };
    e.points += r.confirmedPoints || r.provisionalPoints;
    byPlayer.set(r.playerId, e);
  }
  const shortlist = [...byPlayer.values()].sort((a, b) => b.points - a.points || a.player.lastName.localeCompare(b.player.lastName)).slice(0, SHORTLIST);
  const [tallies, mine] = await Promise.all([
    prisma.fanVote.groupBy({ by: ['playerId'], where: { gameweekId: gw.id }, _count: { _all: true } }),
    userId ? prisma.fanVote.findUnique({ where: { userId_gameweekId: { userId, gameweekId: gw.id } } }) : null,
  ]);
  const count = new Map(tallies.map((t) => [t.playerId, t._count._all]));
  const total = tallies.reduce((n, t) => n + t._count._all, 0);
  return {
    gameweek: { id: gw.id, number: gw.number, name: gw.name },
    totalVotes: total,
    myVote: mine?.playerId ?? null,
    candidates: shortlist.map((c) => {
      const votes = count.get(c.player.id) ?? 0;
      return {
        player: { id: c.player.id, firstName: c.player.firstName, lastName: c.player.lastName, position: c.player.position, club: c.player.club },
        points: c.points,
        match: c.match,
        votes,
        pct: total ? Math.round((votes / total) * 100) : 0,
      };
    }),
  };
}

votesRouter.get(
  '/player-of-the-week',
  ah(async (req, res) => {
    res.json(await poll(req.user?.id));
  }),
);

votesRouter.post(
  '/player-of-the-week',
  requireAuth,
  ah(async (req, res) => {
    const { playerId } = parse(z.object({ playerId: z.string().min(1) }), req.body);
    const current = await poll(req.user!.id);
    if (!current) throw badRequest('There is no vote open yet.');
    if (!current.candidates.some((c) => c.player.id === playerId)) throw badRequest('That player is not on this week’s shortlist.');
    await prisma.fanVote.upsert({
      where: { userId_gameweekId: { userId: req.user!.id, gameweekId: current.gameweek.id } },
      create: { userId: req.user!.id, gameweekId: current.gameweek.id, playerId },
      update: { playerId },
    });
    res.json(await poll(req.user!.id));
  }),
);

/** Team of the Week: fans pick a whole eleven from the shortlist. */
votesRouter.get(
  '/team-of-the-week',
  ah(async (req, res) => {
    res.json(await teamPoll(req.user?.id));
  }),
);

votesRouter.post(
  '/team-of-the-week',
  requireAuth,
  ah(async (req, res) => {
    const { playerIds } = parse(z.object({ playerIds: z.array(z.string().min(1)).length(11) }), req.body);
    res.json(await saveTeamVote(req.user!.id, playerIds));
  }),
);
