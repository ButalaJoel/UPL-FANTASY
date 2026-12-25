import { CHIP_INFO, CHIPS, defaultLineup, fixtureDifficulty, transferCost, type Chip, type GameRules, validateLineup, validateSquad, type Position, type SquadPlayer } from '@kiwanja/core';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { audit } from '../lib/audit.js';
import { badRequest, conflict, notFound } from '../lib/http.js';
import { currentSeason, getGameRules } from '../lib/settings.js';
import { leagueTable } from '../routes/public.js';
import { nextGameweek } from './gameweeks.js';

export async function myTeam(userId: string) {
  const season = await currentSeason();
  return prisma.fantasyTeam.findUnique({ where: { userId_seasonId: { userId, seasonId: season.id } } });
}

const toSquadPlayers = (players: { id: string; position: string; clubId: string; price: number }[]): SquadPlayer[] =>
  players.map((p) => ({ playerId: p.id, position: p.position as Position, clubId: p.clubId, price: p.price }));

/** Create a fantasy team from a full squad selection. */
export async function createTeam(userId: string, name: string, playerIds: string[]) {
  const season = await currentSeason();
  if (await myTeam(userId)) throw conflict('You already have a team this season');
  const rules = await getGameRules();
  const players = await prisma.player.findMany({ where: { id: { in: playerIds }, active: true } });
  if (players.length !== playerIds.length) throw badRequest('Some selected players are not available');
  const squad = toSquadPlayers(players);
  const issues = validateSquad(squad, rules);
  if (issues.length) throw badRequest(issues[0].message, { issues });
  const lineup = defaultLineup(squad, rules);
  const cost = players.reduce((s, p) => s + p.price, 0);
  const next = await nextGameweek(season.id);
  const priceOf = new Map(players.map((p) => [p.id, p.price]));

  const team = await prisma.$transaction(async (tx) => {
    const t = await tx.fantasyTeam.create({
      data: { userId, seasonId: season.id, name, bank: rules.squad.budget - cost, freeTransfers: 0, startGameweek: next?.number ?? 1 },
    });
    await tx.fantasySquadPlayer.createMany({ data: lineup.map((l) => ({ teamId: t.id, playerId: l.playerId, purchasePrice: priceOf.get(l.playerId)!, slot: l.slot, isCaptain: l.isCaptain, isViceCaptain: l.isViceCaptain })) });
    // Everyone joins the overall league automatically.
    const overall = await tx.fantasyLeague.findFirst({ where: { seasonId: season.id, isSystem: true, clubId: null } });
    if (overall) await tx.leagueMember.create({ data: { leagueId: overall.id, teamId: t.id } });
    await audit(userId, 'fantasy.team.create', 'fantasy_team', t.id, { name, cost }, tx);
    return t;
  });
  return team;
}

/** Save starting XI, bench order, captain and vice-captain for the next deadline. */
export async function saveLineup(userId: string, picks: { playerId: string; slot: number; isCaptain: boolean; isViceCaptain: boolean }[]) {
  const team = await myTeam(userId);
  if (!team) throw notFound('Team');
  const rules = await getGameRules();
  const squad = await prisma.fantasySquadPlayer.findMany({ where: { teamId: team.id }, include: { player: true } });
  const owned = new Map(squad.map((s) => [s.playerId, s]));
  if (picks.length !== squad.length || picks.some((p) => !owned.has(p.playerId))) throw badRequest('The line-up must contain exactly your squad players');
  const full = picks.map((p) => ({ ...p, position: owned.get(p.playerId)!.player.position as Position }));
  const issues = validateLineup(full, rules);
  if (issues.length) throw badRequest(issues[0].message, { issues });
  await prisma.$transaction(async (tx) => {
    // Two-phase slot update avoids unique (teamId, slot) clashes while swapping.
    for (const p of full) await tx.fantasySquadPlayer.update({ where: { teamId_playerId: { teamId: team.id, playerId: p.playerId } }, data: { slot: 100 + p.slot } });
    for (const p of full) await tx.fantasySquadPlayer.update({ where: { teamId_playerId: { teamId: team.id, playerId: p.playerId } }, data: { slot: p.slot, isCaptain: p.isCaptain, isViceCaptain: p.isViceCaptain } });
  });
  return { ok: true };
}

/** Preview or apply transfers. Costs follow the configured free-transfer and hit rules. */
export async function transfers(userId: string, list: { outId: string; inId: string }[], useWildcard: boolean, apply: boolean) {
  const team = await myTeam(userId);
  if (!team) throw notFound('Team');
  const season = await currentSeason();
  const gw = await nextGameweek(season.id);
  if (!gw) throw conflict('There is no upcoming gameweek to make transfers for');
  const rules = await getGameRules();
  const squad = await prisma.fantasySquadPlayer.findMany({ where: { teamId: team.id }, include: { player: true } });
  const outIds = list.map((t) => t.outId);
  const inIds = list.map((t) => t.inId);
  if (new Set(outIds).size !== outIds.length || new Set(inIds).size !== inIds.length) throw badRequest('Each player can only be transferred once');
  const owned = new Map(squad.map((s) => [s.playerId, s]));
  for (const id of outIds) if (!owned.has(id)) throw badRequest('You can only sell players in your squad');
  for (const id of inIds) if (owned.has(id) && !outIds.includes(id)) throw badRequest('That player is already in your squad');
  const incoming = await prisma.player.findMany({ where: { id: { in: inIds }, active: true } });
  if (incoming.length !== inIds.length) throw badRequest('Some players are not available');
  const inMap = new Map(incoming.map((p) => [p.id, p]));
  for (const t of list) if (owned.get(t.outId)!.player.position !== inMap.get(t.inId)!.position) throw badRequest('Transfers must replace a player with one in the same position');

  // Selling price = current price (prototype rule; configurable profit-sharing can come later).
  const sellValue = list.reduce((s, t) => s + owned.get(t.outId)!.player.price, 0);
  const buyValue = list.reduce((s, t) => s + inMap.get(t.inId)!.price, 0);
  const bank = team.bank + sellValue - buyValue;
  const newSquad = [
    ...squad.filter((s) => !outIds.includes(s.playerId)).map((s) => ({ id: s.playerId, position: s.player.position, clubId: s.player.clubId, price: s.player.price })),
    ...incoming.map((p) => ({ id: p.id, position: p.position, clubId: p.clubId, price: p.price })),
  ];
  const issues = validateSquad(
    newSquad.map((p) => ({ playerId: p.id, position: p.position as Position, clubId: p.clubId, price: 0 })),
    rules,
  );
  if (bank < 0) issues.push({ code: 'BUDGET', message: `Not enough money in the bank (short by ${(-bank / 10).toFixed(1)}m)` });

  const hasPlayed = (await prisma.fantasyGameweekPick.count({ where: { teamId: team.id } })) > 0;
  const wildcardsLeft = rules.transfers.wildcardsPerSeason - team.wildcardsUsed;
  const wildcardActive = team.wildcardGameweek === gw.number;
  if (useWildcard && !wildcardActive && wildcardsLeft <= 0) issues.push({ code: 'WILDCARD', message: 'No wildcards left this season' });
  if (useWildcard && !wildcardActive) {
    const other = await prisma.fantasyChip.findFirst({ where: { teamId: team.id, gameweekNumber: gw.number } });
    if (other) issues.push({ code: 'CHIP', message: `${CHIP_INFO[other.chip].label} is already active this gameweek: only one chip per gameweek` });
  }
  const freeHitActive = !!(await prisma.fantasyChip.findFirst({ where: { teamId: team.id, gameweekNumber: gw.number, chip: 'FREE_HIT' } }));
  const unlimited = !hasPlayed && rules.transfers.unlimitedBeforeFirstDeadline;
  const { cost, freeUsed } = transferCost({ count: list.length, freeTransfers: team.freeTransfers, hitCost: rules.transfers.hitCost, wildcard: useWildcard || wildcardActive || freeHitActive, unlimited });
  const preview = { gameweek: gw.number, count: list.length, cost, freeUsed, freeTransfers: team.freeTransfers, bankAfter: bank, unlimited, wildcard: useWildcard || wildcardActive, freeHit: freeHitActive, issues };
  if (!apply || issues.length) {
    if (apply) throw badRequest(issues[0].message, preview);
    return preview;
  }

  await prisma.$transaction(async (tx) => {
    for (const t of list) {
      const old = owned.get(t.outId)!;
      const p = inMap.get(t.inId)!;
      await tx.fantasySquadPlayer.delete({ where: { id: old.id } });
      await tx.fantasySquadPlayer.create({ data: { teamId: team.id, playerId: p.id, purchasePrice: p.price, slot: old.slot, isCaptain: old.isCaptain, isViceCaptain: old.isViceCaptain } });
    }
    // Spread the hit across the records so each transfer explains its cost.
    let remainingCost = cost;
    for (const [i, t] of list.entries()) {
      const c = i < freeUsed ? 0 : Math.min(remainingCost, rules.transfers.hitCost);
      remainingCost -= c;
      await tx.fantasyTransfer.create({
        data: { teamId: team.id, gameweekId: gw.id, playerOutId: t.outId, playerInId: t.inId, priceOut: owned.get(t.outId)!.player.price, priceIn: inMap.get(t.inId)!.price, cost: unlimited ? 0 : c, isWildcard: useWildcard || wildcardActive, isFreeHit: freeHitActive },
      });
    }
    await tx.fantasyTeam.update({
      where: { id: team.id },
      data: {
        bank,
        freeTransfers: Math.max(0, team.freeTransfers - freeUsed),
        ...(useWildcard && !wildcardActive ? { wildcardsUsed: { increment: 1 }, wildcardGameweek: gw.number } : {}),
      },
    });
    await audit(userId, 'fantasy.transfer', 'fantasy_team', team.id, { list, cost, gameweek: gw.number }, tx);
  });
  return { ...preview, applied: true };
}

// ---------------------------------------------------------------------------------------
// Chips

export interface ChipState {
  chip: Chip | 'WILDCARD';
  label: string;
  short: string;
  help: string;
  /** AVAILABLE: can be played for the next deadline. ACTIVE: queued for it. PLAYED: used in an earlier gameweek. */
  status: 'AVAILABLE' | 'ACTIVE' | 'PLAYED' | 'UNAVAILABLE';
  gameweek: number | null;
  left?: number;
}

/** The chips bar on Pick Team and Transfers: what each chip is doing for this team. */
export async function chipStates(team: { id: string; wildcardsUsed: number; wildcardGameweek: number | null }, nextNumber: number | null, rules: GameRules): Promise<ChipState[]> {
  const played = await prisma.fantasyChip.findMany({ where: { teamId: team.id } });
  const busy = nextNumber != null && (team.wildcardGameweek === nextNumber || played.some((c) => c.gameweekNumber === nextNumber));
  const wcLeft = rules.transfers.wildcardsPerSeason - team.wildcardsUsed;
  const out: ChipState[] = [];
  if (rules.transfers.wildcardsPerSeason > 0) {
    const active = nextNumber != null && team.wildcardGameweek === nextNumber;
    out.push({ chip: 'WILDCARD', ...CHIP_INFO.WILDCARD, status: active ? 'ACTIVE' : wcLeft > 0 && !busy && nextNumber != null ? 'AVAILABLE' : wcLeft > 0 ? 'UNAVAILABLE' : 'PLAYED', gameweek: active ? nextNumber : team.wildcardGameweek, left: wcLeft });
  }
  // Transfers are already unlimited before a team's first deadline, so a Free Hit would be wasted.
  const hasPlayed = (await prisma.fantasyGameweekPick.count({ where: { teamId: team.id } })) > 0;
  for (const chip of CHIPS) {
    if (!chipEnabled(chip, rules)) continue;
    const row = played.find((c) => c.chip === chip);
    const status: ChipState['status'] = row ? (row.gameweekNumber === nextNumber ? 'ACTIVE' : 'PLAYED') : busy || nextNumber == null || (chip === 'FREE_HIT' && !hasPlayed) ? 'UNAVAILABLE' : 'AVAILABLE';
    out.push({ chip, ...CHIP_INFO[chip], status, gameweek: row?.gameweekNumber ?? null });
  }
  return out;
}

const chipEnabled = (chip: Chip, rules: GameRules) => ({ FREE_HIT: rules.chips.freeHit, BENCH_BOOST: rules.chips.benchBoost, TRIPLE_CAPTAIN: rules.chips.tripleCaptain })[chip];

/** The squad kept safe while a Free Hit is being used. */
interface SavedSquad {
  bank: number;
  players: { playerId: string; purchasePrice: number; slot: number; isCaptain: boolean; isViceCaptain: boolean }[];
}

/** Put back the squad and bank from before the Free Hit (after its deadline, or when it is cancelled). */
export async function restoreFreeHitSquad(tx: Prisma.TransactionClient, teamId: string, saved: Prisma.JsonValue) {
  const { bank, players } = saved as unknown as SavedSquad;
  await tx.fantasySquadPlayer.deleteMany({ where: { teamId } });
  await tx.fantasySquadPlayer.createMany({ data: players.map((p) => ({ ...p, teamId })) });
  await tx.fantasyTeam.update({ where: { id: teamId }, data: { bank } });
}

/** Play or cancel a chip for the next deadline. Cancelling is allowed until the deadline. */
export async function setChip(userId: string, chip: Chip, active: boolean) {
  const team = await myTeam(userId);
  if (!team) throw notFound('Team');
  const season = await currentSeason();
  const gw = await nextGameweek(season.id);
  if (!gw) throw conflict('There is no upcoming gameweek to play a chip in');
  const rules = await getGameRules();
  if (!chipEnabled(chip, rules)) throw badRequest(`${CHIP_INFO[chip].label} is switched off this season`);
  const existing = await prisma.fantasyChip.findUnique({ where: { teamId_chip: { teamId: team.id, chip } } });
  if (active) {
    if (existing) throw conflict(existing.gameweekNumber === gw.number ? `${CHIP_INFO[chip].label} is already active` : `You played ${CHIP_INFO[chip].label} in gameweek ${existing.gameweekNumber}`);
    const other = await prisma.fantasyChip.findFirst({ where: { teamId: team.id, gameweekNumber: gw.number } });
    if (other || team.wildcardGameweek === gw.number) throw conflict(`Only one chip per gameweek: ${other ? CHIP_INFO[other.chip].label : 'Wildcard'} is already active`);
    if (chip === 'FREE_HIT') {
      if (!(await prisma.fantasyGameweekPick.count({ where: { teamId: team.id } }))) throw conflict('Your transfers are already unlimited before your first deadline: save the Free Hit for later');
      const squad = await prisma.fantasySquadPlayer.findMany({ where: { teamId: team.id }, select: { playerId: true, purchasePrice: true, slot: true, isCaptain: true, isViceCaptain: true }, orderBy: { slot: 'asc' } });
      const savedSquad: SavedSquad = { bank: team.bank, players: squad };
      await prisma.fantasyChip.create({ data: { teamId: team.id, chip, gameweekNumber: gw.number, savedSquad: savedSquad as unknown as Prisma.InputJsonValue } });
    } else await prisma.fantasyChip.create({ data: { teamId: team.id, chip, gameweekNumber: gw.number } });
  } else {
    if (!existing || existing.gameweekNumber !== gw.number) throw conflict(`${CHIP_INFO[chip].label} is not active for ${gw.name}`);
    await prisma.$transaction(async (tx) => {
      if (existing.savedSquad) {
        await restoreFreeHitSquad(tx, team.id, existing.savedSquad);
        await tx.fantasyTransfer.deleteMany({ where: { teamId: team.id, gameweekId: gw.id, isFreeHit: true } });
      }
      await tx.fantasyChip.delete({ where: { id: existing.id } });
    });
  }
  await audit(userId, active ? 'fantasy.chip.play' : 'fantasy.chip.cancel', 'fantasy_team', team.id, { chip, gameweek: gw.number });
  return chipStates(team, gw.number, rules);
}

// ---------------------------------------------------------------------------------------
// Upcoming fixtures with difficulty, for the shirts on Pick Team and Transfers

export interface UpcomingFixture {
  gameweek: number | null;
  opponent: string;
  home: boolean;
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export async function upcomingByClub(seasonId: string, perClub = 3): Promise<Map<string, UpcomingFixture[]>> {
  const [table, fixtures] = await Promise.all([
    leagueTable(seasonId),
    prisma.fixture.findMany({
      where: { seasonId, status: 'SCHEDULED', kickoffAt: { gte: new Date(Date.now() - 6 * 3600_000) } },
      orderBy: { kickoffAt: 'asc' },
      select: { homeClubId: true, awayClubId: true, homeClub: { select: { shortName: true } }, awayClub: { select: { shortName: true } }, gameweek: { select: { number: true } } },
    }),
  ]);
  const rank = new Map(table.map((r, i) => [r.clubId, i + 1]));
  const out = new Map<string, UpcomingFixture[]>();
  const add = (clubId: string, f: UpcomingFixture) => {
    const list = out.get(clubId) ?? [];
    if (list.length < perClub) out.set(clubId, [...list, f]);
  };
  for (const f of fixtures) {
    add(f.homeClubId, { gameweek: f.gameweek?.number ?? null, opponent: f.awayClub.shortName, home: true, difficulty: fixtureDifficulty(rank.get(f.awayClubId) ?? 9, table.length || 18, true) });
    add(f.awayClubId, { gameweek: f.gameweek?.number ?? null, opponent: f.homeClub.shortName, home: false, difficulty: fixtureDifficulty(rank.get(f.homeClubId) ?? 9, table.length || 18, false) });
  }
  return out;
}
