import { DISCIPLINE } from '@kiwanja/core';
import { prisma } from '../db.js';
import { audit } from '../lib/audit.js';

/** Season stats imported from the official site cover matches before this time; later matches are counted from our own events. */
export const STATS_AS_OF = new Date(process.env.UPL_STATS_AS_OF ?? '2026-12-08T21:00:00Z');

/**
 * Runs once when a match is published:
 * 1. players of both clubs who were serving a ban have served one match of it;
 * 2. a red card bans for DISCIPLINE.redCardBan matches;
 * 3. reaching every DISCIPLINE.yellowCardLimit-th yellow card of the season bans for DISCIPLINE.yellowCardBan matches.
 * Bans show on the player as SUSPENDED with 0% chance of playing, and clear themselves once served.
 */
export async function applyDiscipline(fixtureId: string, userId: string | null) {
  const done = await prisma.auditLog.findFirst({ where: { action: 'discipline.apply', entityId: fixtureId } });
  if (done) return;
  const fixture = await prisma.fixture.findUnique({ where: { id: fixtureId }, include: { homeClub: true, awayClub: true } });
  if (!fixture || fixture.kickoffAt < STATS_AS_OF) return; // already in the imported season stats

  // 1. Serve: one match off every ban at both clubs.
  const serving = await prisma.player.findMany({ where: { clubId: { in: [fixture.homeClubId, fixture.awayClubId] }, suspensionMatches: { gt: 0 } } });
  for (const p of serving) {
    const left = p.suspensionMatches - 1;
    await prisma.player.update({
      where: { id: p.id },
      data: left > 0 ? { suspensionMatches: left, statusUpdatedAt: new Date() } : { suspensionMatches: 0, ...(p.status === 'SUSPENDED' ? { status: 'AVAILABLE', statusNote: null, chanceOfPlaying: null, expectedReturn: null } : {}), statusUpdatedAt: new Date() },
    });
  }

  // 2 and 3. New bans from this match.
  const cards = await prisma.matchEvent.findMany({ where: { fixtureId, status: 'VERIFIED', code: { in: ['YELLOW_CARD', 'RED_CARD'] }, playerId: { not: null } } });
  const bans = new Map<string, { matches: number; reason: string[] }>();
  const opponent = (clubId: string) => (clubId === fixture.homeClubId ? fixture.awayClub.name : fixture.homeClub.name);
  for (const playerId of new Set(cards.map((c) => c.playerId!))) {
    const player = await prisma.player.findUnique({ where: { id: playerId } });
    if (!player) continue;
    const mine = cards.filter((c) => c.playerId === playerId);
    const ban = { matches: 0, reason: [] as string[] };
    if (mine.some((c) => c.code === 'RED_CARD')) {
      ban.matches += DISCIPLINE.redCardBan;
      ban.reason.push(`red card v ${opponent(player.clubId)}`);
    }
    const yellowsHere = mine.filter((c) => c.code === 'YELLOW_CARD').length;
    if (yellowsHere) {
      const imported = Number((player.seasonStats as { yellowCards?: number } | null)?.yellowCards ?? 0);
      const tracked = await prisma.matchEvent.count({
        where: { playerId, code: 'YELLOW_CARD', status: 'VERIFIED', fixtureId: { not: fixtureId }, fixture: { status: 'PUBLISHED', kickoffAt: { gte: STATS_AS_OF } } },
      });
      const before = imported + tracked;
      const after = before + yellowsHere;
      const limit = DISCIPLINE.yellowCardLimit;
      if (Math.floor(after / limit) > Math.floor(before / limit) && !mine.some((c) => c.code === 'RED_CARD')) {
        ban.matches += DISCIPLINE.yellowCardBan;
        ban.reason.push(`${after} yellow cards this season`);
      }
    }
    if (ban.matches) bans.set(playerId, ban);
  }
  for (const [playerId, ban] of bans) {
    const p = await prisma.player.update({
      where: { id: playerId },
      data: { status: 'SUSPENDED', suspensionMatches: { increment: ban.matches }, chanceOfPlaying: 0, statusNote: `Suspended: ${ban.reason.join(', ')}`, statusUpdatedAt: new Date() },
    });
    await prisma.notification.createMany({
      data: (await prisma.fantasySquadPlayer.findMany({ where: { playerId }, include: { team: { select: { userId: true } } } })).map((s) => ({
        userId: s.team.userId,
        type: 'PLAYER',
        title: `${p.firstName} ${p.lastName} is suspended`,
        body: `${ban.reason.join(', ')}. Misses the next ${p.suspensionMatches} match${p.suspensionMatches > 1 ? 'es' : ''}.`,
        link: `/players/${p.id}`,
      })),
    });
  }
  await audit(userId, 'discipline.apply', 'fixture', fixtureId, { served: serving.map((p) => p.id), bans: Object.fromEntries(bans) });
}
