import { Router } from 'express';
import { joinLeagueSchema, leagueCreateSchema } from '@kiwanja/core';
import { prisma } from '../db.js';
import { requireAuth } from '../lib/auth.js';
import { ah, badRequest, conflict, forbidden, notFound, parse } from '../lib/http.js';
import { currentSeason } from '../lib/settings.js';
import { myTeam } from '../services/fantasy.js';
import { nextGameweek } from '../services/gameweeks.js';
import { z } from 'zod';
import { classicStandings, cupView, h2hView, isOverall, myPlace, syncClubLeague, uniqueCode } from '../services/leagues.js';

export const leaguesRouter = Router();

leaguesRouter.get(
  '/overall',
  ah(async (req, res) => {
    res.json(await classicStandings(null, { limit: Math.min(Number(req.query.limit ?? 50), 200), offset: Number(req.query.offset ?? 0), gameweekId: (req.query.gameweekId as string) || null }));
  }),
);

leaguesRouter.get(
  '/mine',
  requireAuth,
  ah(async (req, res) => {
    const team = await myTeam(req.user!.id);
    if (!team) return res.json({ leagues: [], cups: [] });
    await syncClubLeague(req.user!.id, team.id);
    const leagues = await prisma.fantasyLeague.findMany({ where: { members: { some: { teamId: team.id } } }, include: { _count: { select: { members: true } }, club: { select: { id: true, shortName: true, primaryColor: true, secondaryColor: true } } }, orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }] });
    const withRank = await Promise.all(
      leagues.map(async (l) => {
        // FPL-style groups: general (automatic), private and public classic, head-to-head.
        const category = l.isSystem ? 'GENERAL' : l.type === 'H2H' ? 'H2H' : l.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC';
        if (l.type !== 'CLASSIC') {
          const h = await h2hView(l.id);
          const pos = h.table.findIndex((r) => r.teamId === team.id);
          return { ...l, category, myRank: pos >= 0 ? pos + 1 : null, myLastRank: null, isOwner: l.ownerId === req.user!.id };
        }
        const place = await myPlace(isOverall(l) ? null : l.id, team.id);
        return { ...l, category, myRank: place?.rank ?? null, myLastRank: place?.lastRank ?? null, isOwner: l.ownerId === req.user!.id };
      }),
    );
    const cups = await prisma.fantasyCup.findMany({ where: { fixtures: { some: { OR: [{ teamAId: team.id }, { teamBId: team.id }] } } } });
    res.json({ leagues: withRank, cups });
  }),
);

leaguesRouter.get(
  '/public',
  ah(async (_req, res) => {
    const season = await currentSeason();
    res.json(await prisma.fantasyLeague.findMany({ where: { seasonId: season.id, visibility: 'PUBLIC', isSystem: false }, include: { _count: { select: { members: true } } }, orderBy: { createdAt: 'asc' } }));
  }),
);

leaguesRouter.post(
  '/',
  requireAuth,
  ah(async (req, res) => {
    const body = parse(leagueCreateSchema, req.body);
    const team = await myTeam(req.user!.id);
    if (!team) throw badRequest('Create your fantasy team first');
    const season = await currentSeason();
    const next = await nextGameweek(season.id);
    // Ordinary users create private leagues; public leagues are created by administrators.
    const visibility = req.user!.role === 'FANTASY_USER' ? 'PRIVATE' : body.visibility;
    const league = await prisma.fantasyLeague.create({
      data: { seasonId: season.id, name: body.name, type: body.type, visibility, code: await uniqueCode(), ownerId: req.user!.id, startGameweek: body.startGameweek ?? next?.number ?? 1, members: { create: { teamId: team.id } } },
    });
    res.status(201).json(league);
  }),
);

leaguesRouter.post(
  '/join',
  requireAuth,
  ah(async (req, res) => {
    const { code } = parse(joinLeagueSchema, req.body);
    const team = await myTeam(req.user!.id);
    if (!team) throw badRequest('Create your fantasy team first');
    const league = await prisma.fantasyLeague.findUnique({ where: { code }, include: { _count: { select: { h2hMatches: true } } } });
    if (!league) throw notFound('League with that code');
    if (league.type === 'H2H' && league._count.h2hMatches > 0) throw conflict('This head-to-head league has already started');
    if (await prisma.leagueMember.findUnique({ where: { leagueId_teamId: { leagueId: league.id, teamId: team.id } } })) throw conflict(`You are already in ${league.name}`);
    await prisma.leagueMember.create({ data: { leagueId: league.id, teamId: team.id } });
    res.json(league);
  }),
);

leaguesRouter.post(
  '/:id/join',
  requireAuth,
  ah(async (req, res) => {
    const team = await myTeam(req.user!.id);
    if (!team) throw badRequest('Create your fantasy team first');
    const league = await prisma.fantasyLeague.findUnique({ where: { id: req.params.id } });
    if (!league || league.visibility !== 'PUBLIC') throw notFound('Public league');
    await prisma.leagueMember.create({ data: { leagueId: league.id, teamId: team.id } });
    res.json(league);
  }),
);

leaguesRouter.delete(
  '/:id/membership',
  requireAuth,
  ah(async (req, res) => {
    const team = await myTeam(req.user!.id);
    const league = await prisma.fantasyLeague.findUnique({ where: { id: req.params.id } });
    if (!team || !league) throw notFound('League');
    if (league.isSystem) throw forbidden(isOverall(league) ? 'You cannot leave the overall league' : 'Club leagues follow your favourite club: change it in your profile');
    await prisma.leagueMember.delete({ where: { leagueId_teamId: { leagueId: league.id, teamId: team.id } } });
    res.json({ ok: true });
  }),
);

/** Invite link preview: /leagues/join/<code> shows the league before you join. */
leaguesRouter.get(
  '/code/:code',
  ah(async (req, res) => {
    const league = await prisma.fantasyLeague.findUnique({ where: { code: req.params.code.toUpperCase() }, select: { id: true, name: true, type: true, startGameweek: true, owner: { select: { displayName: true } }, _count: { select: { members: true } } } });
    if (!league) throw notFound('League with that code');
    res.json(league);
  }),
);

leaguesRouter.get(
  '/:id',
  ah(async (req, res) => {
    const league = await prisma.fantasyLeague.findUnique({ where: { id: req.params.id }, include: { owner: { select: { displayName: true } }, club: { select: { id: true, name: true, shortName: true, primaryColor: true, secondaryColor: true } }, _count: { select: { members: true } } } });
    if (!league) throw notFound('League');
    const team = req.user ? await myTeam(req.user.id) : null;
    const member = team ? !!(await prisma.leagueMember.findUnique({ where: { leagueId_teamId: { leagueId: league.id, teamId: team.id } } })) || isOverall(league) : false;
    const me = { teamId: team?.id ?? null, isMember: member, isOwner: !!req.user && league.ownerId === req.user.id, canLeave: member && !league.isSystem };
    // The code is only for members: it's how friends get in.
    const safe = { ...league, code: member || league.visibility === 'PUBLIC' ? league.code : '' };
    if (league.type === 'H2H') return res.json({ league: safe, me, h2h: await h2hView(league.id) });
    res.json({ league: safe, me, standings: await classicStandings(isOverall(league) ? null : league.id, { limit: 200, gameweekId: (req.query.gameweekId as string) || null }) });
  }),
);

/** League admin (the creator): rename. */
leaguesRouter.patch(
  '/:id',
  requireAuth,
  ah(async (req, res) => {
    const { name } = parse(z.object({ name: z.string().trim().min(3).max(40) }), req.body);
    const league = await prisma.fantasyLeague.findUnique({ where: { id: req.params.id } });
    if (!league) throw notFound('League');
    if (league.ownerId !== req.user!.id) throw forbidden('Only the league admin can rename it');
    res.json(await prisma.fantasyLeague.update({ where: { id: league.id }, data: { name } }));
  }),
);

/** League admin: remove a team (not yourself) before a head-to-head schedule is drawn. */
leaguesRouter.delete(
  '/:id/members/:teamId',
  requireAuth,
  ah(async (req, res) => {
    const league = await prisma.fantasyLeague.findUnique({ where: { id: req.params.id }, include: { _count: { select: { h2hMatches: true } } } });
    if (!league) throw notFound('League');
    if (league.ownerId !== req.user!.id) throw forbidden('Only the league admin can remove teams');
    const own = await myTeam(req.user!.id);
    if (own?.id === req.params.teamId) throw badRequest('You cannot remove your own team: leave the league instead');
    if (league.type === 'H2H' && league._count.h2hMatches > 0) throw conflict('Teams cannot be removed once the head-to-head schedule is drawn');
    await prisma.leagueMember.delete({ where: { leagueId_teamId: { leagueId: league.id, teamId: req.params.teamId } } }).catch(() => {
      throw notFound('Team in this league');
    });
    res.json({ ok: true });
  }),
);

leaguesRouter.get(
  '/cups/all',
  ah(async (_req, res) => {
    const season = await currentSeason();
    res.json(await prisma.fantasyCup.findMany({ where: { seasonId: season.id }, include: { league: { select: { name: true } }, _count: { select: { fixtures: true } } }, orderBy: { createdAt: 'desc' } }));
  }),
);

leaguesRouter.get(
  '/cups/:id',
  ah(async (req, res) => {
    res.json(await cupView(req.params.id));
  }),
);
