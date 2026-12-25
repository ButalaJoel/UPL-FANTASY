import { Router } from 'express';
import { EVENT_TYPES, LIVE_STATUSES, POSITIONS, computeStandings, type Position } from '@kiwanja/core';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { ah, notFound } from '../lib/http.js';
import { currentSeason, getGameRules, getScoringRules } from '../lib/settings.js';
import { currentGameweek, nextGameweek } from '../services/gameweeks.js';
import { matchContext } from '../services/matchContext.js';
import { matchState } from '../services/matchState.js';
import { aggregateOrEmpty, playerAggregates } from '../services/playerStats.js';

export const publicRouter = Router();

const clubLite = { id: true, name: true, shortName: true, primaryColor: true, secondaryColor: true, origin: true } as const;

publicRouter.get(
  '/meta',
  ah(async (_req, res) => {
    const season = await currentSeason();
    const [rules, scoring, current, next, eventTypes, sources] = await Promise.all([
      getGameRules(),
      getScoringRules(),
      currentGameweek(season.id),
      nextGameweek(season.id),
      prisma.eventType.findMany({ orderBy: { sortOrder: 'asc' } }),
      prisma.dataSource.findMany({ where: { active: true }, select: { id: true, name: true, kind: true, attribution: true, url: true } }),
    ]);
    res.json({
      season: { id: season.id, name: season.name, competition: season.competition.name },
      rules,
      scoringRules: scoring,
      currentGameweek: current,
      nextGameweek: next,
      eventTypes: eventTypes.map((e) => ({ ...EVENT_TYPES.find((d) => d.code === e.code), ...e })),
      dataSources: sources,
    });
  }),
);

publicRouter.get(
  '/clubs',
  ah(async (_req, res) => {
    res.json(await prisma.club.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { players: true } } } }));
  }),
);

/** Statuses whose score is final enough to count in the league table. */
const RESULT_STATUSES = ['FULL_TIME', 'COMPLETED', 'PUBLISHED'] as const;
const fixtureInclude = { homeClub: { select: clubLite }, awayClub: { select: clubLite }, gameweek: { select: { id: true, number: true, name: true } } } as const;

export async function leagueTable(seasonId: string) {
  const [clubs, results] = await Promise.all([
    prisma.club.findMany({ select: clubLite }),
    prisma.fixture.findMany({ where: { seasonId, status: { in: [...RESULT_STATUSES] } }, select: { id: true, homeClubId: true, awayClubId: true, homeScore: true, awayScore: true, kickoffAt: true } }),
  ]);
  const byId = new Map(clubs.map((c) => [c.id, c]));
  return computeStandings(clubs, results).map((r) => ({ ...r, club: byId.get(r.clubId)! }));
}

/** UPL league table, built from every finished result. */
publicRouter.get(
  '/table',
  ah(async (_req, res) => {
    const season = await currentSeason();
    res.json({ season: season.name, rows: await leagueTable(season.id) });
  }),
);

/** Club page: overview (next match, form, table position), squad, matches and stats. */
publicRouter.get(
  '/clubs/:id',
  ah(async (req, res) => {
    const club = await prisma.club.findUnique({ where: { id: req.params.id }, include: { _count: { select: { fans: true } } } });
    if (!club) throw notFound('Club');
    const season = await currentSeason();
    const [table, fixtures, players, followers] = await Promise.all([
      leagueTable(season.id),
      prisma.fixture.findMany({ where: { seasonId: season.id, OR: [{ homeClubId: club.id }, { awayClubId: club.id }] }, include: fixtureInclude, orderBy: { kickoffAt: 'asc' } }),
      prisma.player.findMany({ where: { clubId: club.id, active: true }, orderBy: [{ position: 'asc' }, { shirtNumber: 'asc' }, { lastName: 'asc' }] }),
      prisma.user.count({ where: { followedClubIds: { has: club.id } } }),
    ]);
    const agg = await playerAggregates(players.map((p) => p.id));
    const squad = players.map((p) => ({ ...p, stats: aggregateOrEmpty(agg, p.id) }));
    const done = fixtures.filter((f) => (RESULT_STATUSES as readonly string[]).includes(f.status));
    const upcoming = fixtures.filter((f) => f.status === 'SCHEDULED' && f.kickoffAt.getTime() > Date.now() - 3 * 3600_000);
    const live = fixtures.filter((f) => (LIVE_STATUSES as string[]).includes(f.status));
    const season_ = (p: (typeof squad)[number]) => (p.seasonStats ?? {}) as { goals?: number; assists?: number; yellowCards?: number; redCards?: number; appearances?: number };
    const leaders = (k: 'goals' | 'assists' | 'appearances' | 'yellowCards') =>
      squad
        .filter((p) => (season_(p)[k] ?? 0) > 0)
        .sort((a, b) => (season_(b)[k] ?? 0) - (season_(a)[k] ?? 0))
        .slice(0, 5)
        .map((p) => ({ id: p.id, firstName: p.firstName, lastName: p.lastName, position: p.position, value: season_(p)[k] ?? 0 }));
    const standing = table.find((r) => r.clubId === club.id) ?? null;
    res.json({
      club: { ...club, fans: club._count.fans, followers, _count: undefined },
      standing,
      table,
      live: live[0] ?? null,
      nextFixture: upcoming[0] ?? null,
      recent: done.slice(-5),
      upcoming: upcoming.slice(0, 5),
      fixtures,
      squad,
      leaders: { goals: leaders('goals'), assists: leaders('assists'), appearances: leaders('appearances'), yellowCards: leaders('yellowCards') },
      totals: {
        goalsFor: standing?.goalsFor ?? 0,
        goalsAgainst: standing?.goalsAgainst ?? 0,
        cleanSheets: done.filter((f) => (f.homeClubId === club.id ? f.awayScore : f.homeScore) === 0).length,
        yellowCards: squad.reduce((n, p) => n + (season_(p).yellowCards ?? 0), 0),
        redCards: squad.reduce((n, p) => n + (season_(p).redCards ?? 0), 0),
        squadSize: squad.length,
      },
    });
  }),
);

/** Live coverage numbers for the public "How our data is collected" page. */
publicRouter.get(
  '/stats/coverage',
  ah(async (_req, res) => {
    const season = await currentSeason();
    const [clubs, players, played, scheduled, tracked, events, verified, eventTypes, sources, analysts] = await Promise.all([
      prisma.club.count(),
      prisma.player.count({ where: { active: true } }),
      prisma.fixture.count({ where: { seasonId: season.id, status: { in: [...RESULT_STATUSES] } } }),
      prisma.fixture.count({ where: { seasonId: season.id, status: 'SCHEDULED' } }),
      prisma.fixture.count({ where: { seasonId: season.id, events: { some: {} } } }),
      prisma.matchEvent.count(),
      prisma.matchEvent.count({ where: { status: 'VERIFIED' } }),
      prisma.eventType.count(),
      prisma.dataSource.findMany({ where: { active: true }, select: { name: true, kind: true, attribution: true, url: true } }),
      prisma.user.count({ where: { role: { in: ['MATCH_ANALYST', 'MATCH_SUPERVISOR'] } } }),
    ]);
    res.json({ clubs, players, played, scheduled, tracked, events, verified, eventTypes, sources, analysts });
  }),
);

/** Official season totals (from the UPL site plus our tracking), for the stats hub. */
publicRouter.get(
  '/stats/season',
  ah(async (_req, res) => {
    const players = await prisma.player.findMany({ where: { active: true }, include: { club: { select: clubLite } } });
    res.json(
      players
        .filter((p) => p.seasonStats)
        .map((p) => ({ id: p.id, firstName: p.firstName, lastName: p.lastName, position: p.position, price: p.price, status: p.status, club: p.club, seasonStats: p.seasonStats })),
    );
  }),
);

publicRouter.get(
  '/players',
  ah(async (req, res) => {
    const q = String(req.query.q ?? '').trim();
    const position = POSITIONS.includes(req.query.position as Position) ? (req.query.position as Position) : undefined;
    const where: Prisma.PlayerWhereInput = {
      active: true,
      ...(req.query.club ? { clubId: String(req.query.club) } : {}),
      ...(position ? { position } : {}),
      ...(req.query.maxPrice ? { price: { lte: Number(req.query.maxPrice) } } : {}),
      ...(q ? { OR: [{ firstName: { contains: q, mode: 'insensitive' } }, { lastName: { contains: q, mode: 'insensitive' } }] } : {}),
    };
    const players = await prisma.player.findMany({ where, include: { club: { select: clubLite } } });
    const agg = await playerAggregates(players.map((p) => p.id));
    const sort = String(req.query.sort ?? 'totalPoints');
    const rows = players.map((p) => ({ ...p, stats: aggregateOrEmpty(agg, p.id) }));
    const key = (r: (typeof rows)[number]): number => (sort === 'price' ? r.price : ((r.stats as unknown as Record<string, number>)[sort] ?? r.stats.totalPoints));
    rows.sort((a, b) => key(b) - key(a) || b.price - a.price);
    const limit = Math.min(Number(req.query.limit ?? 500), 500);
    res.json({ total: rows.length, players: rows.slice(0, limit) });
  }),
);

publicRouter.get(
  '/players/:id',
  ah(async (req, res) => {
    const player = await prisma.player.findUnique({ where: { id: req.params.id }, include: { club: true, source: { select: { name: true, kind: true } }, priceChanges: { orderBy: { createdAt: 'desc' }, take: 10 } } });
    if (!player) throw notFound('Player');
    const [agg, history, upcoming] = await Promise.all([
      playerAggregates([player.id]),
      prisma.playerFixturePoints.findMany({
        where: { playerId: player.id },
        include: { fixture: { include: { homeClub: { select: clubLite }, awayClub: { select: clubLite }, gameweek: { select: { number: true } } } } },
        orderBy: { fixture: { kickoffAt: 'desc' } },
      }),
      prisma.fixture.findMany({
        where: { status: 'SCHEDULED', OR: [{ homeClubId: player.clubId }, { awayClubId: player.clubId }] },
        include: { homeClub: { select: clubLite }, awayClub: { select: clubLite }, gameweek: { select: { number: true } } },
        orderBy: { kickoffAt: 'asc' },
        take: 5,
      }),
    ]);
    const stats = await prisma.playerMatchStat.findMany({ where: { playerId: player.id, basis: 'PROVISIONAL' } });
    const statByFixture = new Map(stats.map((s) => [s.fixtureId, s]));
    res.json({
      player,
      stats: aggregateOrEmpty(agg, player.id),
      history: history.map((h) => ({ ...h, stat: statByFixture.get(h.fixtureId) ?? null })),
      upcoming,
    });
  }),
);

publicRouter.get(
  '/gameweeks',
  ah(async (_req, res) => {
    const season = await currentSeason();
    const gws = await prisma.gameweek.findMany({ where: { seasonId: season.id }, orderBy: { number: 'asc' }, include: { _count: { select: { fixtures: true } } } });
    const stats = await prisma.fantasyGameweekScore.groupBy({ by: ['gameweekId'], _avg: { provisionalPoints: true }, _max: { provisionalPoints: true } });
    const m = new Map(stats.map((s) => [s.gameweekId, s]));
    res.json(gws.map((g) => ({ ...g, averagePoints: Math.round(m.get(g.id)?._avg.provisionalPoints ?? 0), highestPoints: m.get(g.id)?._max.provisionalPoints ?? 0 })));
  }),
);

publicRouter.get(
  '/fixtures',
  ah(async (req, res) => {
    const season = await currentSeason();
    const where: Prisma.FixtureWhereInput = { seasonId: season.id };
    if (req.query.gameweek) where.gameweek = { number: Number(req.query.gameweek) };
    if (req.query.club) where.OR = [{ homeClubId: String(req.query.club) }, { awayClubId: String(req.query.club) }];
    if (req.query.live === '1') where.status = { in: [...LIVE_STATUSES] };
    const fixtures = await prisma.fixture.findMany({
      where,
      include: { homeClub: { select: clubLite }, awayClub: { select: clubLite }, gameweek: { select: { id: true, number: true, name: true } } },
      orderBy: { kickoffAt: 'asc' },
    });
    res.json(fixtures);
  }),
);

publicRouter.get(
  '/matches/:id',
  ah(async (req, res) => {
    const state = await matchState(req.params.id);
    // Public view: hide internal assignment details.
    res.json({ ...state, assignments: undefined, events: state.events.map((e) => ({ ...e, recordedBy: undefined, verifications: e.verifications.map((v) => ({ decision: v.decision, createdAt: v.createdAt })) })) });
  }),
);

/** What surrounds a match: form, table places, earlier meetings, players to watch and club news. */
publicRouter.get(
  '/matches/:id/context',
  ah(async (req, res) => {
    res.json(await matchContext(req.params.id));
  }),
);

publicRouter.get(
  '/stats/leaders',
  ah(async (_req, res) => {
    const players = await prisma.player.findMany({ where: { active: true }, include: { club: { select: clubLite } } });
    const agg = await playerAggregates();
    const rows = players.map((p) => ({ id: p.id, firstName: p.firstName, lastName: p.lastName, position: p.position, price: p.price, club: p.club, origin: p.origin, stats: aggregateOrEmpty(agg, p.id) }));
    const top = (k: keyof (typeof rows)[number]['stats'], n = 10) => [...rows].filter((r) => (r.stats[k] as number) > 0).sort((a, b) => (b.stats[k] as number) - (a.stats[k] as number)).slice(0, n);
    res.json({
      points: top('totalPoints'),
      goals: top('goals'),
      assists: top('assists'),
      cleanSheets: top('cleanSheets'),
      saves: top('saves'),
      form: top('form'),
      selected: top('selectedByPct'),
      cards: [...rows].filter((r) => r.stats.yellowCards + r.stats.redCards > 0).sort((a, b) => b.stats.yellowCards + 3 * b.stats.redCards - (a.stats.yellowCards + 3 * a.stats.redCards)).slice(0, 10),
    });
  }),
);
