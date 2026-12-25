import { FINISHED_STATUSES, type ClubAlertType } from '@kiwanja/core';
import type { MatchEvent } from '@prisma/client';
import { prisma } from '../db.js';
import { emit } from '../lib/realtime.js';

/**
 * In-app alerts for fans who follow a club. Each alert has a key, unique per fan, so a sweep, a
 * replayed offline event or a restart can ask for the same alert again without sending it twice.
 */
interface Alert {
  type: ClubAlertType;
  key: string;
  clubIds: string[];
  title: string;
  body: string;
  link: string;
}

const HOUR = 3600_000;
/** Events synced from an offline tablet long after they happened are old news. */
const STALE_MS = 15 * 60_000;
const include = { homeClub: { select: { name: true, shortName: true } }, awayClub: { select: { name: true, shortName: true } } } as const;
type Named = { homeClub: { name: string }; awayClub: { name: string }; homeScore: number; awayScore: number };
const versus = (f: Named) => `${f.homeClub.name} v ${f.awayClub.name}`;
const score = (f: Named) => `${f.homeClub.name} ${f.homeScore}-${f.awayScore} ${f.awayClub.name}`;
/** Kick-off time in Uganda, whatever clock the server runs on. */
const ugandaTime = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kampala' });

export async function sendClubAlert(a: Alert): Promise<number> {
  const fans = await prisma.user.findMany({ where: { active: true, followedClubIds: { hasSome: a.clubIds }, clubAlertTypes: { has: a.type } }, select: { id: true } });
  if (!fans.length) return 0;
  const sent = await prisma.notification.createManyAndReturn({
    data: fans.map((u) => ({ userId: u.id, type: `CLUB_${a.type}`, key: a.key, title: a.title, body: a.body, link: a.link })),
    skipDuplicates: true,
    select: { userId: true },
  });
  for (const n of sent) emit(`user:${n.userId}`, 'notification', { title: a.title, body: a.body, link: a.link });
  return sent.length;
}

const loadMatch = (id: string) => prisma.fixture.findUniqueOrThrow({ where: { id }, include });

/** An alert that fails must never undo or block what the analyst just recorded. */
async function safely(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (e) {
    console.error('club alert failed', e);
  }
}

/** Called right after an analyst records an event, once the score has been recalculated. */
export const alertMatchEvent = (event: MatchEvent) =>
  safely(async () => {
    if (!['MATCH_START', 'GOAL', 'OWN_GOAL', 'RED_CARD', 'FULL_TIME'].includes(event.code)) return;
    if (Date.now() - event.clientRecordedAt.getTime() > STALE_MS) return;
    const f = await loadMatch(event.fixtureId);
    const base = { clubIds: [f.homeClubId, f.awayClubId], link: `/match/${f.id}` };
    if (event.code === 'MATCH_START') return sendClubAlert({ ...base, type: 'KICK_OFF', key: `ko:${f.id}`, title: `Kick-off: ${versus(f)}`, body: 'The match is under way. Follow it live.' });
    if (event.code === 'FULL_TIME') return sendClubAlert(fullTime(f));
    const player = event.playerId ? await prisma.player.findUnique({ where: { id: event.playerId }, select: { firstName: true, lastName: true } }) : null;
    const name = player ? `${player.firstName} ${player.lastName}`.trim() : '';
    const club = event.side === 'HOME' ? f.homeClub.name : f.awayClub.name;
    if (event.code === 'RED_CARD') return sendClubAlert({ ...base, type: 'RED_CARDS', key: `red:${event.id}`, title: `Red card: ${name} (${club})`, body: `${score(f)}, ${event.minute}'` });
    const own = event.code === 'OWN_GOAL';
    return sendClubAlert({ ...base, type: 'GOALS', key: `goal:${event.id}`, title: `Goal! ${score(f)}`, body: `${name}${own ? ' (own goal)' : ''}, ${event.minute}'` });
  });

/** A goal that a supervisor takes away: tell the fans who heard about it. */
export const alertEventRemoved = (event: MatchEvent) =>
  safely(async () => {
    if (event.code !== 'GOAL' && event.code !== 'OWN_GOAL') return;
    const told = await prisma.notification.findMany({ where: { key: `goal:${event.id}` }, select: { userId: true } });
    if (!told.length) return;
    const f = await loadMatch(event.fixtureId);
    const n = { title: `Goal ruled out: ${score(f)}`, body: `The goal in minute ${event.minute} no longer counts.`, link: `/match/${f.id}` };
    const sent = await prisma.notification.createManyAndReturn({ data: told.map((t) => ({ userId: t.userId, type: 'CLUB_GOALS', key: `goal-off:${event.id}`, ...n })), skipDuplicates: true, select: { userId: true } });
    for (const s of sent) emit(`user:${s.userId}`, 'notification', n);
  });

const fullTime = (f: Named & { id: string; homeClubId: string; awayClubId: string }): Alert => ({
  type: 'FULL_TIME',
  key: `ft:${f.id}`,
  clubIds: [f.homeClubId, f.awayClubId],
  title: `Full-time: ${score(f)}`,
  body: 'See the match centre and the updated table.',
  link: `/match/${f.id}`,
});

/** Everything that comes due with time or arrives from an import. Safe to run as often as you like. */
export async function sendDueClubAlerts(now = new Date()): Promise<number> {
  const at = (ms: number) => new Date(now.getTime() + ms);
  let sent = 0;
  const upcoming = await prisma.fixture.findMany({ where: { status: 'SCHEDULED', kickoffAt: { gt: now, lte: at(1.5 * HOUR) } }, include: { ...include, squad: { where: { isStarter: true }, select: { side: true } } } });
  for (const f of upcoming) {
    const base = { clubIds: [f.homeClubId, f.awayClubId], link: `/match/${f.id}` };
    if (f.kickoffAt <= at(HOUR)) sent += await sendClubAlert({ ...base, type: 'REMINDER', key: `soon:${f.id}`, title: `${versus(f)} at ${ugandaTime(f.kickoffAt)}`, body: `Kick-off is less than an hour away${f.venue ? `, at ${f.venue}` : ''}.` });
    if (f.squad.filter((s) => s.side === 'HOME').length === 11 && f.squad.filter((s) => s.side === 'AWAY').length === 11)
      sent += await sendClubAlert({ ...base, type: 'LINEUPS', key: `xi:${f.id}`, title: `Line-ups are in: ${versus(f)}`, body: 'See both starting elevens.' });
  }
  // Results that were typed in or imported, rather than tapped in live. Same-day only: older scores are not news.
  const results = await prisma.fixture.findMany({ where: { status: { in: [...FINISHED_STATUSES] }, kickoffAt: { gte: at(-24 * HOUR), lte: now } }, include });
  for (const f of results) sent += await sendClubAlert(fullTime(f));
  const news = await prisma.newsArticle.findMany({ where: { status: 'PUBLISHED', publishedAt: { gte: at(-6 * HOUR), lte: now }, clubIds: { isEmpty: false } }, select: { id: true, slug: true, title: true, clubIds: true, sourceName: true } });
  for (const a of news) sent += await sendClubAlert({ type: 'NEWS', key: `news:${a.id}`, clubIds: a.clubIds, title: a.title, body: a.sourceName ? `From ${a.sourceName}` : 'Club news', link: `/news/${a.slug}` });
  return sent;
}
