import { bestXI, DEFAULT_FANTASY_PRIZES, fantasyPrizesSchema, fixtureDifficulty, setPieceTakersSchema, type FantasyPrizes, type SetPieceTakers } from '@kiwanja/core';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { prisma } from '../db.js';
import { badRequest } from '../lib/http.js';
import { getGameRules } from '../lib/settings.js';
import { leagueTable } from '../routes/public.js';
import { currentGameweek, nextGameweek } from './gameweeks.js';
import { playerAggregates } from './playerStats.js';

const clubLite = { id: true, name: true, shortName: true, primaryColor: true, secondaryColor: true } as const;
const playerSelect = { id: true, firstName: true, lastName: true, position: true, price: true, status: true, club: { select: clubLite } } as const;

/**
 * Everything the Fantasy home page shows apart from your own team: the gameweek in numbers,
 * the Team of the Week, the players everyone is picking and selling, price changes and the
 * fixture difficulty ticker. One request, so the page appears in one go on a slow connection.
 */
export async function fantasyHub(seasonId: string) {
  const rules = await getGameRules();
  const [current, next] = await Promise.all([currentGameweek(seasonId), nextGameweek(seasonId)]);
  // The gameweek to report on: the current one once it has started, otherwise the last one that did.
  const reportGw =
    current && current.status !== 'UPCOMING'
      ? current
      : await prisma.gameweek.findFirst({ where: { seasonId, status: { not: 'UPCOMING' }, scores: { some: {} } }, orderBy: { number: 'desc' } });

  // Transfer trends for the coming deadline; until anyone moves, show the moves made before the last one.
  const transferGw = next && (await prisma.fantasyTransfer.count({ where: { gameweekId: next.id } })) ? next : (reportGw ?? next);

  const [teamCount, scores, points, captains, transfersIn, transfersOut, priceMoves, aggregates] = await Promise.all([
    prisma.fantasyTeam.count({ where: { seasonId } }),
    reportGw ? prisma.fantasyGameweekScore.aggregate({ where: { gameweekId: reportGw.id }, _avg: { provisionalPoints: true }, _max: { provisionalPoints: true }, _count: true }) : null,
    reportGw ? prisma.playerFixturePoints.groupBy({ by: ['playerId'], where: { gameweekId: reportGw.id }, _sum: { provisionalPoints: true, minutes: true } }) : [],
    reportGw ? prisma.fantasyGameweekPick.groupBy({ by: ['playerId'], where: { gameweekId: reportGw.id, isCaptain: true }, _count: true }) : [],
    transferGw ? prisma.fantasyTransfer.groupBy({ by: ['playerInId'], where: { gameweekId: transferGw.id }, _count: true }) : [],
    transferGw ? prisma.fantasyTransfer.groupBy({ by: ['playerOutId'], where: { gameweekId: transferGw.id }, _count: true }) : [],
    prisma.playerPriceChange.findMany({ where: { gameweekId: { not: null } }, orderBy: { createdAt: 'desc' }, take: 60 }),
    playerAggregates(),
  ]);

  const captainTotal = captains.reduce((s, c) => s + c._count, 0);
  const played = points.filter((p) => (p._sum.minutes ?? 0) > 0);
  const ids = new Set<string>([
    ...played.map((p) => p.playerId),
    ...captains.map((c) => c.playerId),
    ...transfersIn.map((t) => t.playerInId),
    ...transfersOut.map((t) => t.playerOutId),
    ...priceMoves.map((m) => m.playerId),
  ]);
  const selected = [...aggregates.entries()].filter(([, a]) => a.selectedByPct > 0).sort((a, b) => b[1].selectedByPct - a[1].selectedByPct).slice(0, 10);
  selected.forEach(([id]) => ids.add(id));
  const players = await prisma.player.findMany({ where: { id: { in: [...ids] } }, select: playerSelect });
  const byId = new Map(players.map((p) => [p.id, p]));
  const withPlayer = <T extends { playerId: string }>(rows: T[]) => rows.flatMap((r) => (byId.get(r.playerId) ? [{ ...r, player: byId.get(r.playerId)! }] : []));

  // Team of the Week: the best eleven of the gameweek in a legal formation.
  const scored = withPlayer(played.map((p) => ({ playerId: p.playerId, points: p._sum.provisionalPoints ?? 0 }))).map((r) => ({ id: r.playerId, position: r.player.position, points: r.points, player: r.player }));
  scored.sort((a, b) => b.points - a.points || (aggregates.get(b.id)?.totalPoints ?? 0) - (aggregates.get(a.id)?.totalPoints ?? 0));
  const xi = bestXI(scored, rules.formations);
  const star = scored[0] ?? null;

  // Price changes since the most recent gameweek that had any.
  const latestMoveGw = priceMoves[0]?.gameweekId;
  const moves = withPlayer(priceMoves.filter((m) => m.gameweekId === latestMoveGw)).map((m) => ({ player: m.player, oldPrice: m.oldPrice, newPrice: m.newPrice }));

  // Fixture ticker: each club's next five matches, coloured by the opponent's place in the table.
  const [table, upcoming] = await Promise.all([
    leagueTable(seasonId),
    prisma.fixture.findMany({ where: { seasonId, status: 'SCHEDULED', kickoffAt: { gte: new Date(Date.now() - 6 * 3600_000) } }, orderBy: { kickoffAt: 'asc' }, select: { id: true, homeClubId: true, awayClubId: true, kickoffAt: true, gameweek: { select: { number: true } } } }),
  ]);
  const rank = new Map(table.map((r, i) => [r.clubId, i + 1]));
  const ticker = table
    .map((row) => {
      const mine = upcoming.filter((f) => f.homeClubId === row.clubId || f.awayClubId === row.clubId).slice(0, 5);
      const fixtures = mine.map((f) => {
        const home = f.homeClubId === row.clubId;
        const oppId = home ? f.awayClubId : f.homeClubId;
        const opp = table.find((t) => t.clubId === oppId)?.club;
        return { fixtureId: f.id, gameweek: f.gameweek?.number ?? null, kickoffAt: f.kickoffAt, home, opponent: opp ? { id: opp.id, shortName: opp.shortName, primaryColor: opp.primaryColor, secondaryColor: opp.secondaryColor } : null, difficulty: fixtureDifficulty(rank.get(oppId) ?? 9, table.length, home) };
      });
      const ease = fixtures.length ? fixtures.reduce((s, f) => s + f.difficulty, 0) / fixtures.length : 9;
      return { club: { id: row.club.id, name: row.club.name, shortName: row.club.shortName, primaryColor: row.club.primaryColor, secondaryColor: row.club.secondaryColor }, position: rank.get(row.clubId) ?? 0, fixtures, ease: Math.round(ease * 10) / 10 };
    })
    .filter((t) => t.fixtures.length)
    .sort((a, b) => a.ease - b.ease);

  const pct = (n: number, of: number) => (of ? Math.round((n / of) * 1000) / 10 : 0);
  return {
    teams: teamCount,
    gameweek: reportGw
      ? { id: reportGw.id, number: reportGw.number, name: reportGw.name, status: reportGw.status, average: Math.round(scores?._avg.provisionalPoints ?? 0), highest: scores?._max.provisionalPoints ?? 0, managers: scores?._count ?? 0 }
      : null,
    nextGameweek: next ? { id: next.id, number: next.number, name: next.name, deadlineAt: next.deadlineAt } : null,
    teamOfTheWeek: xi ? { formation: xi.formation, total: xi.total, players: xi.players.map((p) => ({ player: p.player, points: p.points })) } : null,
    star: star ? { player: star.player, points: star.points } : null,
    mostCaptained: withPlayer(captains.map((c) => ({ playerId: c.playerId, count: c._count })))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map((c) => ({ player: c.player, pct: pct(c.count, captainTotal) })),
    mostSelected: selected.flatMap(([id, a]) => (byId.get(id) ? [{ player: byId.get(id)!, pct: a.selectedByPct }] : [])),
    transfersGameweek: transferGw ? { number: transferGw.number, name: transferGw.name } : null,
    transfersIn: withPlayer(transfersIn.map((t) => ({ playerId: t.playerInId, count: t._count })))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .map((t) => ({ player: t.player, count: t.count })),
    transfersOut: withPlayer(transfersOut.map((t) => ({ playerId: t.playerOutId, count: t._count })))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .map((t) => ({ player: t.player, count: t.count })),
    risers: moves.filter((m) => m.newPrice > m.oldPrice).slice(0, 8),
    fallers: moves.filter((m) => m.newPrice < m.oldPrice).slice(0, 8),
    ticker,
  };
}

const SET_PIECES_KEY = 'fantasy.setPieces';
const PRIZES_KEY = 'fantasy.prizes';

async function storedSetPieces(): Promise<{ value: Record<string, SetPieceTakers>; updatedAt: Date | null }> {
  const row = await prisma.appSetting.findUnique({ where: { key: SET_PIECES_KEY } });
  const parsed = z.record(setPieceTakersSchema).safeParse(row?.value ?? {});
  return { value: parsed.success ? parsed.data : {}, updatedAt: row?.updatedAt ?? null };
}

/** Every club with its penalty, free-kick and corner takers (empty lists until an analyst sets them). */
export async function setPieces() {
  const [{ value, updatedAt }, clubs] = await Promise.all([storedSetPieces(), prisma.club.findMany({ select: clubLite, orderBy: { name: 'asc' } })]);
  const ids = Object.values(value).flatMap((v) => [...v.penalties, ...v.freeKicks, ...v.corners]);
  const players = await prisma.player.findMany({ where: { id: { in: ids } }, select: playerSelect });
  const byId = new Map(players.map((p) => [p.id, p]));
  const list = (xs: string[] | undefined) => (xs ?? []).flatMap((id) => (byId.get(id) ? [byId.get(id)!] : []));
  return {
    updatedAt,
    clubs: clubs.map((club) => ({ club, penalties: list(value[club.id]?.penalties), freeKicks: list(value[club.id]?.freeKicks), corners: list(value[club.id]?.corners), note: value[club.id]?.note ?? null, provisional: value[club.id]?.provisional ?? false })),
  };
}

export async function saveSetPieces(clubId: string, takers: SetPieceTakers, userId: string) {
  const { value } = await storedSetPieces();
  const ids = [...takers.penalties, ...takers.freeKicks, ...takers.corners];
  const wrong = await prisma.player.count({ where: { id: { in: ids }, clubId: { not: clubId } } });
  if (wrong) throw badRequest('Set-piece takers must play for the club');
  value[clubId] = { ...takers, provisional: false }; // a person has checked it now
  await prisma.appSetting.upsert({ where: { key: SET_PIECES_KEY }, create: { key: SET_PIECES_KEY, value, updatedById: userId }, update: { value, updatedById: userId } });
}

export interface ProvisionalTakers {
  clubId: string;
  /** Full names, first choice first. */
  penalties: string[];
  freeKicks: string[];
  corners: string[];
  note: string | null;
}

/**
 * Fills in provisional takers (data/upl-2026-27/set-pieces.csv) for clubs nobody has set in Data Ops.
 * A club saved by an admin is never touched; a provisional one follows the file. Safe to repeat.
 */
export async function applyProvisionalSetPieces(rows: ProvisionalTakers[]) {
  const { value } = await storedSetPieces();
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const missing: string[] = [];
  let filled = 0;
  let kept = 0;
  for (const row of rows) {
    if (value[row.clubId] && !value[row.clubId].provisional) {
      kept++;
      continue;
    }
    const squad = await prisma.player.findMany({ where: { clubId: row.clubId, active: true }, select: { id: true, firstName: true, lastName: true } });
    const ids = (names: string[]) =>
      names.flatMap((name) => {
        const p = squad.find((x) => norm(`${x.firstName} ${x.lastName}`) === norm(name));
        if (!p) missing.push(name);
        return p ? [p.id] : [];
      });
    const takers = { penalties: ids(row.penalties), freeKicks: ids(row.freeKicks), corners: ids(row.corners) };
    if (!takers.penalties.length && !takers.freeKicks.length && !takers.corners.length) {
      delete value[row.clubId]; // the player has left: show "Not confirmed yet" rather than an old name
      continue;
    }
    value[row.clubId] = { ...takers, note: row.note, provisional: true };
    filled++;
  }
  const before = await prisma.appSetting.findUnique({ where: { key: SET_PIECES_KEY } });
  // Only write on a change, so "Updated" on the page keeps its meaning across server restarts.
  if (!isDeepStrictEqual(before?.value ?? {}, JSON.parse(JSON.stringify(value)))) {
    await prisma.appSetting.upsert({ where: { key: SET_PIECES_KEY }, create: { key: SET_PIECES_KEY, value }, update: { value } });
  }
  return { filled, kept, missing: [...new Set(missing)] };
}

export async function prizes(): Promise<FantasyPrizes & { updatedAt: Date | null }> {
  const row = await prisma.appSetting.findUnique({ where: { key: PRIZES_KEY } });
  const parsed = fantasyPrizesSchema.safeParse(row?.value);
  return { ...(parsed.success ? parsed.data : DEFAULT_FANTASY_PRIZES), updatedAt: row?.updatedAt ?? null };
}

export async function savePrizes(value: FantasyPrizes, userId: string) {
  await prisma.appSetting.upsert({ where: { key: PRIZES_KEY }, create: { key: PRIZES_KEY, value, updatedById: userId }, update: { value, updatedById: userId } });
}
