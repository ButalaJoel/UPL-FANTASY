import { bestXI, type Position } from '@kiwanja/core';
import { prisma } from '../db.js';
import { getGameRules } from '../lib/settings.js';

const clubLite = { id: true, name: true, shortName: true, primaryColor: true, secondaryColor: true } as const;
const playerSelect = { id: true, firstName: true, lastName: true, position: true, price: true, status: true, club: { select: clubLite } } as const;

export interface DreamPick<P> {
  player: P;
  points: number;
}

/** The best eleven in a legal formation and the top scorer. Level points go to the player with more points over the season. */
export function dreamEleven<P extends { id: string; position: Position }>(picks: DreamPick<P>[], seasonTotal: (playerId: string) => number, formations: string[]) {
  const sorted = picks
    .map((p) => ({ ...p, id: p.player.id, position: p.player.position }))
    .sort((a, b) => b.points - a.points || seasonTotal(b.id) - seasonTotal(a.id));
  const xi = bestXI(sorted, formations);
  if (!xi) return null;
  const pick = (p: DreamPick<P>): DreamPick<P> => ({ player: p.player, points: p.points });
  return { formation: xi.formation, total: xi.total, players: xi.players.map(pick), star: pick(sorted[0]) };
}

/** Dream Teams of a season: one per gameweek with points, the season so far, and who was picked most often. */
export async function dreamTeams(seasonId: string) {
  const [rules, season, gameweeks, rows] = await Promise.all([
    getGameRules(),
    prisma.season.findUniqueOrThrow({ where: { id: seasonId }, select: { id: true, name: true, isCurrent: true } }),
    prisma.gameweek.findMany({ where: { seasonId }, select: { id: true, number: true, name: true, status: true }, orderBy: { number: 'asc' } }),
    prisma.playerFixturePoints.groupBy({ by: ['gameweekId', 'playerId'], where: { gameweek: { seasonId }, minutes: { gt: 0 } }, _sum: { provisionalPoints: true } }),
  ]);
  const players = new Map((await prisma.player.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.playerId))] } }, select: playerSelect })).map((p) => [p.id, p]));
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(r.playerId, (totals.get(r.playerId) ?? 0) + (r._sum.provisionalPoints ?? 0));
  const total = (id: string) => totals.get(id) ?? 0;
  const eleven = (picks: { playerId: string; points: number }[]) => dreamEleven(picks.flatMap((p) => (players.has(p.playerId) ? [{ player: players.get(p.playerId)!, points: p.points }] : [])), total, rules.formations);

  const weeks = gameweeks.flatMap(({ id, ...gw }) => {
    const xi = eleven(rows.filter((r) => r.gameweekId === id).map((r) => ({ playerId: r.playerId, points: r._sum.provisionalPoints ?? 0 })));
    return xi ? [{ ...gw, ...xi }] : [];
  });
  const count = new Map<string, number>();
  for (const p of weeks.flatMap((w) => w.players)) count.set(p.player.id, (count.get(p.player.id) ?? 0) + 1);
  return {
    season,
    overall: eleven([...totals].map(([playerId, points]) => ({ playerId, points }))),
    weeks,
    appearances: [...count]
      .sort((a, b) => b[1] - a[1] || total(b[0]) - total(a[0]))
      .slice(0, 10)
      .map(([id, times]) => ({ player: players.get(id)!, times, points: total(id) })),
  };
}
