import { cupRoundName, cupSize, drawCup, h2hStandings, inviteCode } from '@kiwanja/core';
import type { CupFixture } from '@prisma/client';
import { prisma } from '../db.js';
import { conflict, notFound } from '../lib/http.js';
import { currentSeason } from '../lib/settings.js';
import { currentGameweek } from './gameweeks.js';

const teamSelect = { id: true, name: true, totalPoints: true, confirmedTotal: true, user: { select: { id: true, displayName: true, avatarColor: true, avatarUrl: true } } } as const;

export async function uniqueCode() {
  for (;;) {
    const code = inviteCode();
    if (!(await prisma.fantasyLeague.findUnique({ where: { code } }))) return code;
  }
}

/** The overall league is the system league without a club. Club fan leagues are system leagues with a club. */
export const isOverall = (l: { isSystem: boolean; clubId?: string | null }) => l.isSystem && !l.clubId;

type RankedRow = { rank: number; lastRank: number | null; teamId: string };

/** Rank with ties sharing a place (1, 2, 2, 4), by a score, oldest team first on ties. */
function rankBy<T extends { id: string }>(rows: T[], score: (r: T) => number): Map<string, number> {
  const sorted = [...rows].sort((a, b) => score(b) - score(a));
  const out = new Map<string, number>();
  let shown = 0;
  let prev: number | null = null;
  sorted.forEach((r, i) => {
    if (score(r) !== prev) shown = i + 1;
    prev = score(r);
    out.set(r.id, shown);
  });
  return out;
}

/**
 * Classic standings: ranked by season total, with the current gameweek score and the rank before this
 * gameweek (for the up/down arrows, like FPL). Always live.
 */
export async function classicStandings(leagueId: string | null, opts: { limit?: number; offset?: number; gameweekId?: string | null } = {}) {
  const season = await currentSeason();
  const gw = opts.gameweekId ? await prisma.gameweek.findUnique({ where: { id: opts.gameweekId } }) : await currentGameweek(season.id);
  const where = leagueId ? { leagues: { some: { leagueId } } } : { seasonId: season.id };
  const teams = await prisma.fantasyTeam.findMany({
    where,
    select: { ...teamSelect, scores: gw ? { where: { gameweekId: gw.id }, select: { provisionalPoints: true, confirmedPoints: true, transferCost: true } } : false },
    orderBy: [{ totalPoints: 'desc' }, { createdAt: 'asc' }],
  });
  const gwScore = (t: (typeof teams)[number]) => (t as { scores?: { provisionalPoints: number; confirmedPoints: number; transferCost: number }[] }).scores?.[0];
  const gwNet = (t: (typeof teams)[number]) => {
    const s = gwScore(t);
    return s ? s.provisionalPoints - s.transferCost : 0;
  };
  const now = rankBy(teams, (t) => t.totalPoints);
  // Before this gameweek: everyone's total without this gameweek's points (only once points exist).
  // No "last rank" in a team's first gameweek, when everyone was still level on zero.
  const hasHistory = teams.some((t) => gwNet(t) !== 0) && teams.some((t) => t.totalPoints - gwNet(t) !== 0);
  const before = hasHistory ? rankBy(teams, (t) => t.totalPoints - gwNet(t)) : null;
  const offset = opts.offset ?? 0;
  const rows = teams.slice(offset, offset + (opts.limit ?? 50)).map((t) => {
    const s = gwScore(t);
    return {
      rank: now.get(t.id)!,
      lastRank: before?.get(t.id) ?? null,
      teamId: t.id,
      teamName: t.name,
      manager: t.user,
      totalPoints: t.totalPoints,
      confirmedTotal: t.confirmedTotal,
      gameweekPoints: s ? s.provisionalPoints - s.transferCost : 0,
      gameweekConfirmed: s ? s.confirmedPoints - s.transferCost : 0,
    };
  });
  return { gameweek: gw ? { id: gw.id, number: gw.number, status: gw.status } : null, total: teams.length, rows };
}

/** One team's place in a classic league, now and before this gameweek. */
export async function myPlace(leagueId: string | null, teamId: string): Promise<RankedRow | null> {
  const s = await classicStandings(leagueId, { limit: 100_000 });
  const r = s.rows.find((x) => x.teamId === teamId);
  return r ? { rank: r.rank, lastRank: r.lastRank, teamId } : null;
}

/** Keep a manager in the fans league of their favourite club (created on first use), and out of the others. */
export async function syncClubLeague(userId: string, teamId: string) {
  const [user, season] = await Promise.all([prisma.user.findUnique({ where: { id: userId }, select: { favouriteClub: { select: { id: true, name: true } } } }), currentSeason()]);
  const club = user?.favouriteClub ?? null;
  await prisma.leagueMember.deleteMany({ where: { teamId, league: { seasonId: season.id, clubId: { not: null, ...(club ? { notIn: [club.id] } : {}) } } } });
  if (!club) return;
  const league =
    (await prisma.fantasyLeague.findUnique({ where: { seasonId_clubId: { seasonId: season.id, clubId: club.id } } })) ??
    (await prisma.fantasyLeague
      .create({ data: { seasonId: season.id, name: `${club.name} fans`, type: 'CLASSIC', visibility: 'PUBLIC', code: await uniqueCode(), isSystem: true, clubId: club.id, startGameweek: 1 } })
      .catch(() => prisma.fantasyLeague.findUniqueOrThrow({ where: { seasonId_clubId: { seasonId: season.id, clubId: club.id } } })));
  await prisma.leagueMember.upsert({ where: { leagueId_teamId: { leagueId: league.id, teamId } }, create: { leagueId: league.id, teamId }, update: {} });
}

export async function teamRank(teamId: string) {
  const team = await prisma.fantasyTeam.findUnique({ where: { id: teamId } });
  if (!team) return null;
  const ahead = await prisma.fantasyTeam.count({ where: { seasonId: team.seasonId, totalPoints: { gt: team.totalPoints } } });
  return ahead + 1;
}

/** H2H matches (scores come live from fantasy_gameweek_scores) and the resulting table. */
export async function h2hView(leagueId: string) {
  const league = await prisma.fantasyLeague.findUnique({ where: { id: leagueId }, include: { members: { include: { team: { select: teamSelect } } } } });
  if (!league) throw notFound('League');
  const matches = await prisma.headToHeadMatch.findMany({ where: { leagueId }, orderBy: [{ gameweekNumber: 'asc' }], include: { gameweek: { select: { id: true, status: true, number: true } } } });
  const gwIds = [...new Set(matches.map((m) => m.gameweekId).filter(Boolean))] as string[];
  const scores = await prisma.fantasyGameweekScore.findMany({ where: { gameweekId: { in: gwIds }, teamId: { in: league.members.map((m) => m.teamId) } } });
  const key = (t: string, g: string) => `${t}:${g}`;
  const scoreMap = new Map(scores.map((s) => [key(s.teamId, s.gameweekId), s.provisionalPoints - s.transferCost]));
  // "AVERAGE" opponent for odd leagues: the league's mean score that gameweek.
  const avg = new Map<string, number>();
  for (const g of gwIds) {
    const xs = scores.filter((s) => s.gameweekId === g).map((s) => s.provisionalPoints - s.transferCost);
    avg.set(g, xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  }
  const rows = matches.map((m) => {
    const g = m.gameweekId ?? '';
    const sa = m.teamAId ? scoreMap.get(key(m.teamAId, g)) ?? 0 : avg.get(g) ?? 0;
    const sb = m.teamBId ? scoreMap.get(key(m.teamBId, g)) ?? 0 : avg.get(g) ?? 0;
    const finished = m.gameweek?.status === 'FINISHED' || m.gameweek?.status === 'LOCKED';
    const live = m.gameweek?.status === 'LIVE';
    return { id: m.id, gameweekNumber: m.gameweekNumber, teamAId: m.teamAId, teamBId: m.teamBId, scoreA: sa, scoreB: sb, finished, live };
  });
  const table = h2hStandings(league.members.map((m) => m.teamId), rows.filter((r) => r.finished || r.live).map((r) => ({ ...r, finished: true })));
  const teams = Object.fromEntries(league.members.map((m) => [m.teamId, m.team]));
  return { league, teams, matches: rows, table };
}

/** Create a knockout cup: entrants are the top teams of a league (or overall) by season points. */
export async function createCup(input: { name: string; leagueId?: string | null; startGameweek: number; maxEntrants: number; method: 'RANDOM' | 'SEEDED' }) {
  const season = await currentSeason();
  const gw = await prisma.gameweek.findFirst({ where: { seasonId: season.id, number: input.startGameweek } });
  if (!gw) throw notFound('Start gameweek');
  if (gw.status !== 'UPCOMING') throw conflict('A cup must start in a future gameweek');
  const teams = await prisma.fantasyTeam.findMany({
    where: { seasonId: season.id, ...(input.leagueId ? { leagues: { some: { leagueId: input.leagueId } } } : {}), squad: { some: {} } },
    orderBy: [{ totalPoints: 'desc' }, { createdAt: 'asc' }],
    take: input.maxEntrants,
    select: { id: true },
  });
  if (teams.length < 2) throw conflict('At least two teams are needed for a cup');
  const size = cupSize(teams.length);
  const rounds = Math.log2(size);
  if ((await cupRoundsLeft(season, gw)) < rounds) throw conflict(`Not enough gameweeks left for ${rounds} rounds`);
  const seed = Math.floor(Math.random() * 1e9);
  const ids = teams.map((t) => t.id);
  const seedOf = new Map(ids.map((id, i) => [id, i + 1]));
  const pairs = drawCup(ids, input.method, seed);
  const cup = await prisma.fantasyCup.create({
    data: {
      seasonId: season.id,
      name: input.name,
      leagueId: input.leagueId ?? null,
      startGameweek: input.startGameweek,
      maxEntrants: input.maxEntrants,
      method: input.method,
      seed,
      fixtures: { create: pairs.map(([a, b], i) => ({ round: 1, roundName: cupRoundName(size), gameweekNumber: input.startGameweek, slot: i + 1, teamAId: a, teamBId: b, seedA: seedOf.get(a), seedB: b ? seedOf.get(b) : null })) },
    },
    include: { fixtures: true },
  });
  await notifyCupTies(cup, cup.fixtures, 'DRAW');
  return cup;
}

/** Weeks a cup starting in `gw` could run: gameweeks already on the calendar, or weeks to the season's end if later ones aren't loaded yet. */
async function cupRoundsLeft(season: { id: string; endDate: Date }, gw: { number: number; deadlineAt: Date }) {
  const listed = await prisma.gameweek.count({ where: { seasonId: season.id, number: { gte: gw.number } } });
  return Math.max(listed, Math.floor((season.endDate.getTime() - gw.deadlineAt.getTime()) / (7 * 86_400_000)));
}

export const SEASON_CUP_NAME = 'UPL Fantasy Cup';

/**
 * The season cup: once a gameweek with fantasy points is final, every team with a squad is entered and
 * the first round is drawn for the next gameweek. If weeks are short, only the best teams qualify.
 * Does nothing when an overall cup exists already, so an admin's own cup is respected.
 */
export async function ensureSeasonCup() {
  const season = await currentSeason();
  if (await prisma.fantasyCup.count({ where: { seasonId: season.id, leagueId: null } })) return null;
  const [scored, gw, entrants] = await Promise.all([
    prisma.fantasyGameweekScore.count({ where: { team: { seasonId: season.id }, gameweek: { status: 'LOCKED' } } }),
    prisma.gameweek.findFirst({ where: { seasonId: season.id, status: 'UPCOMING', deadlineAt: { gt: new Date() } }, orderBy: { number: 'asc' } }),
    prisma.fantasyTeam.count({ where: { seasonId: season.id, squad: { some: {} } } }),
  ]);
  if (!scored || !gw || entrants < 4) return null;
  const rounds = Math.min(Math.ceil(Math.log2(entrants)), await cupRoundsLeft(season, gw));
  if (rounds < 1) return null;
  return createCup({ name: SEASON_CUP_NAME, startGameweek: gw.number, maxEntrants: 2 ** rounds, method: 'SEEDED' });
}

type CupTie = Pick<CupFixture, 'roundName' | 'gameweekNumber' | 'teamAId' | 'teamBId' | 'winnerId' | 'scoreA' | 'scoreB'>;

/** Tell managers who they drew, or how their tie ended. */
export async function notifyCupTies(cup: { id: string; name: string }, ties: CupTie[], kind: 'DRAW' | 'RESULT') {
  const ids = ties.flatMap((t) => [t.teamAId, t.teamBId]).filter((x): x is string => !!x);
  const teams = new Map((await prisma.fantasyTeam.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, userId: true } })).map((t) => [t.id, t]));
  const data = ties.flatMap((t) =>
    ([[t.teamAId, t.teamBId, t.scoreA, t.scoreB], [t.teamBId, t.teamAId, t.scoreB, t.scoreA]] as const).flatMap(([me, them, mine, theirs]) => {
      const team = me ? teams.get(me) : undefined;
      if (!team) return [];
      const rival = them ? teams.get(them)?.name ?? 'your rival' : null;
      const final = t.roundName === 'Final';
      let title: string;
      let body: string;
      if (kind === 'DRAW') {
        title = `${cup.name}: ${t.roundName}`;
        body = rival ? `You play ${rival} in Gameweek ${t.gameweekNumber}. The higher score goes through.` : `You have a bye in Gameweek ${t.gameweekNumber}, so you are already through.`;
      } else {
        if (!rival) return []; // a bye was announced with the draw
        const won = t.winnerId === me;
        title = won ? (final ? `You won the ${cup.name}!` : `You're through in the ${cup.name}`) : `You're out of the ${cup.name}`;
        body = `${t.roundName}: you ${mine ?? 0}, ${rival} ${theirs ?? 0}.${mine === theirs ? ' Level on points, so the season total decided it.' : ''}`;
      }
      return [{ userId: team.userId, type: 'CUP', title, body, link: `/cups/${cup.id}` }];
    }),
  );
  if (data.length) await prisma.notification.createMany({ data });
}

/** Cups a team entered, each with its latest tie. */
export async function myCups(teamId: string) {
  const mine = { OR: [{ teamAId: teamId }, { teamBId: teamId }] };
  const cups = await prisma.fantasyCup.findMany({ where: { fixtures: { some: mine } }, include: { fixtures: { where: mine, orderBy: { round: 'desc' }, take: 1 } }, orderBy: { createdAt: 'desc' } });
  const rivals = cups.map((c) => (c.fixtures[0].teamAId === teamId ? c.fixtures[0].teamBId : c.fixtures[0].teamAId));
  const names = new Map((await prisma.fantasyTeam.findMany({ where: { id: { in: rivals.filter((x): x is string => !!x) } }, select: { id: true, name: true } })).map((t) => [t.id, t.name]));
  return cups.map(({ fixtures: [f], ...c }, i) => ({
    ...c,
    tie: { roundName: f.roundName, gameweekNumber: f.gameweekNumber, rival: rivals[i] ? names.get(rivals[i]!) ?? null : null, result: !f.winnerId ? null : f.winnerId === teamId ? ('WON' as const) : ('LOST' as const) },
  }));
}

export async function cupView(cupId: string) {
  const cup = await prisma.fantasyCup.findUnique({ where: { id: cupId }, include: { fixtures: { orderBy: [{ round: 'asc' }, { slot: 'asc' }] }, league: { select: { id: true, name: true } } } });
  if (!cup) throw notFound('Cup');
  const teamIds = [...new Set(cup.fixtures.flatMap((f) => [f.teamAId, f.teamBId]).filter(Boolean))] as string[];
  const teams = await prisma.fantasyTeam.findMany({ where: { id: { in: teamIds } }, select: teamSelect });
  const gws = await prisma.gameweek.findMany({ where: { seasonId: cup.seasonId, number: { in: [...new Set(cup.fixtures.map((f) => f.gameweekNumber))] } } });
  const gwByNum = new Map(gws.map((g) => [g.number, g]));
  const scores = await prisma.fantasyGameweekScore.findMany({ where: { teamId: { in: teamIds }, gameweekId: { in: gws.map((g) => g.id) } } });
  const live = new Map(scores.map((s) => [`${s.teamId}:${s.gameweekId}`, s.provisionalPoints - s.transferCost]));
  const fixtures = cup.fixtures.map((f) => {
    const g = gwByNum.get(f.gameweekNumber);
    const ls = (t: string | null) => (t && g ? live.get(`${t}:${g.id}`) ?? null : null);
    return { ...f, liveA: f.scoreA ?? ls(f.teamAId), liveB: f.scoreB ?? ls(f.teamBId), gameweekStatus: g?.status ?? 'UPCOMING' };
  });
  return { cup, teams: Object.fromEntries(teams.map((t) => [t.id, t])), fixtures };
}
