import { bestXI, FINISHED_STATUSES, LIVE_STATUSES, POSITIONS, type MatchStatus, type Position } from '@kiwanja/core';
import { prisma } from '../db.js';
import { badRequest } from '../lib/http.js';
import { currentSeason, getGameRules } from '../lib/settings.js';

/** How many players per position fans choose from. */
const SHORTLIST: Record<Position, number> = { GK: 5, DEF: 12, MID: 12, FWD: 8 };
/** Voting opens once this many of a gameweek's matches are over. */
const MIN_RESULTS = 4;
const clubLite = { id: true, name: true, shortName: true, primaryColor: true, secondaryColor: true, origin: true } as const;
const isOver = (s: string) => FINISHED_STATUSES.includes(s as MatchStatus);

/** The gameweek fans vote on: the latest one with enough results and no match in play. */
async function pollGameweek(seasonId: string) {
  const gws = await prisma.gameweek.findMany({
    where: { seasonId, fixtures: { some: { status: { in: [...FINISHED_STATUSES] } } } },
    orderBy: { number: 'desc' },
    take: 5,
    include: { fixtures: { include: { homeClub: { select: clubLite }, awayClub: { select: clubLite } } } },
  });
  return gws.find((g) => {
    const over = g.fixtures.filter((f) => isOver(f.status)).length;
    return over >= Math.min(MIN_RESULTS, g.fixtures.length) && !g.fixtures.some((f) => LIVE_STATUSES.includes(f.status as MatchStatus));
  });
}

/**
 * Team of the Week poll. When our analysts tracked most of the matches the shortlist is the gameweek's top
 * players by fantasy points. When only the scores are known, it is each winning side's regulars,
 * ranked by the result and their season numbers (`basis: 'results'`, and the apps say so).
 */
export async function teamPoll(userId?: string) {
  const season = await currentSeason();
  const [gw, rules] = await Promise.all([pollGameweek(season.id), getGameRules()]);
  if (!gw) return null;
  const over = gw.fixtures.filter((f) => isOver(f.status));
  const matchOf = new Map<string, string>();
  const clubScore = new Map<string, { attack: number; defence: number }>();
  for (const f of over) {
    const line = `${f.homeClub.shortName} ${f.homeScore}-${f.awayScore} ${f.awayClub.shortName}`;
    for (const [club, us, them] of [[f.homeClubId, f.homeScore, f.awayScore], [f.awayClubId, f.awayScore, f.homeScore]] as const) {
      const result = us > them ? 30 : us === them ? 10 : 0;
      const prev = clubScore.get(club) ?? { attack: 0, defence: 0 };
      matchOf.set(club, matchOf.has(club) ? `${matchOf.get(club)}, ${line}` : line);
      clubScore.set(club, { attack: prev.attack + result + us * 10, defence: prev.defence + result + (them === 0 ? 30 : -them * 10) });
    }
  }

  const [points, tracked, votes, mine] = await Promise.all([
    prisma.playerFixturePoints.groupBy({ by: ['playerId'], where: { gameweekId: gw.id, minutes: { gt: 0 } }, _sum: { provisionalPoints: true } }),
    prisma.fixture.count({ where: { id: { in: over.map((f) => f.id) }, points: { some: { minutes: { gt: 0 } } } } }),
    prisma.$queryRaw<{ playerId: string; n: number }[]>`SELECT p AS "playerId", count(*)::int AS n FROM "fan_team_votes", unnest("playerIds") AS p WHERE "gameweekId" = ${gw.id} GROUP BY p`,
    userId ? prisma.fanTeamVote.findUnique({ where: { userId_gameweekId: { userId, gameweekId: gw.id } } }) : null,
  ]);
  const total = await prisma.fanTeamVote.count({ where: { gameweekId: gw.id } });
  const voteCount = new Map(votes.map((v) => [v.playerId, v.n]));
  const pointsOf = new Map(points.map((p) => [p.playerId, p._sum.provisionalPoints ?? 0]));
  // One or two tracked matches must not shut every other club out of the vote.
  const basis = tracked * 2 >= over.length ? ('points' as const) : ('results' as const);

  const players = await prisma.player.findMany({
    where: { OR: [{ id: { in: [...voteCount.keys()] } }, basis === 'points' ? { id: { in: [...pointsOf.keys()] } } : { active: true, clubId: { in: [...clubScore.keys()] } }] },
    include: { club: { select: clubLite } },
  });
  const rank = (p: (typeof players)[number]) => {
    if (basis === 'points') return pointsOf.get(p.id) ?? -99;
    const s = (p.seasonStats ?? {}) as { goals?: number; assists?: number; appearances?: number };
    const club = clubScore.get(p.clubId) ?? { attack: 0, defence: 0 };
    const back = p.position === 'GK' || p.position === 'DEF';
    return (back ? club.defence : club.attack) + (s.appearances ?? 0) * (back ? 3 : 1) + (s.goals ?? 0) * 4 + (s.assists ?? 0) * 3 - (p.status === 'AVAILABLE' ? 0 : 200);
  };
  const ranked = players.map((p) => ({ p, rank: rank(p) })).sort((a, b) => b.rank - a.rank || a.p.lastName.localeCompare(b.p.lastName) || a.p.id.localeCompare(b.p.id));
  const candidates = POSITIONS.flatMap((pos) => {
    const perClub = new Map<string, number>();
    // Scores alone can't separate team-mates, so no club fills a whole line: one keeper, two of the rest.
    const pool = ranked.filter(({ p }) => {
      if (p.position !== pos) return false;
      if (basis === 'points') return true;
      const n = (perClub.get(p.clubId) ?? 0) + 1;
      perClub.set(p.clubId, n);
      return n <= (pos === 'GK' ? 1 : 2);
    });
    const top = pool.slice(0, SHORTLIST[pos]);
    const ids = new Set(top.map((t) => t.p.id));
    // Anyone who already has votes stays on the list, even if later points push them out of the top.
    return [...top, ...ranked.filter(({ p }) => p.position === pos && voteCount.has(p.id) && !ids.has(p.id))];
  }).map(({ p }) => {
    const n = voteCount.get(p.id) ?? 0;
    return {
      player: { id: p.id, firstName: p.firstName, lastName: p.lastName, position: p.position, club: p.club },
      points: basis === 'points' ? pointsOf.get(p.id) ?? 0 : null,
      match: matchOf.get(p.clubId) ?? '',
      votes: n,
      pct: total ? Math.round((n / total) * 100) : 0,
    };
  });

  const xi = total ? bestXI(candidates.filter((c) => c.votes > 0).map((c) => ({ id: c.player.id, position: c.player.position, points: c.votes })), rules.formations) : null;
  return {
    gameweek: { id: gw.id, number: gw.number, name: gw.name },
    basis,
    formations: rules.formations,
    totalVotes: total,
    myTeam: mine?.playerIds ?? null,
    fansTeam: xi ? { formation: xi.formation, playerIds: xi.players.map((p) => p.id) } : null,
    candidates,
  };
}

export async function saveTeamVote(userId: string, playerIds: string[]) {
  const poll = await teamPoll();
  if (!poll) throw badRequest('There is no vote open yet.');
  if (new Set(playerIds).size !== 11) throw badRequest('Pick eleven different players.');
  const byId = new Map(poll.candidates.map((c) => [c.player.id, c.player]));
  if (playerIds.some((id) => !byId.has(id))) throw badRequest('One of those players is not on this week’s shortlist.');
  const count = (pos: Position) => playerIds.filter((id) => byId.get(id)!.position === pos).length;
  const formation = `${count('DEF')}-${count('MID')}-${count('FWD')}`;
  if (count('GK') !== 1 || !poll.formations.includes(formation)) throw badRequest(`Pick one goalkeeper and a formation from ${poll.formations.join(', ')}.`);
  await prisma.fanTeamVote.upsert({
    where: { userId_gameweekId: { userId, gameweekId: poll.gameweek.id } },
    create: { userId, gameweekId: poll.gameweek.id, playerIds },
    update: { playerIds },
  });
  return teamPoll(userId);
}
