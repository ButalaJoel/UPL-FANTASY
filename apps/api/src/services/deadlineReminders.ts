import { prisma } from '../db.js';
import { currentSeason } from '../lib/settings.js';
import { nextGameweek } from './gameweeks.js';

/** Reminders before each deadline: a day before and two hours before. */
const STAGES = [
  { key: '24h', ms: 24 * 3600_000, title: (gw: string) => `${gw} deadline is tomorrow`, body: 'Check your line-up, pick a captain and make your transfers.' },
  { key: '2h', ms: 2 * 3600_000, title: (gw: string) => `${gw} deadline in 2 hours`, body: 'Last chance to change your team before it locks.' },
] as const;

/**
 * Sends each fantasy manager an in-app notification before the next deadline. Safe to run often:
 * each reminder is sent once per gameweek (recorded in app_settings).
 */
export async function sendDeadlineReminders(now = new Date()) {
  const season = await currentSeason();
  const gw = await nextGameweek(season.id);
  if (!gw) return 0;
  const left = gw.deadlineAt.getTime() - now.getTime();
  if (left <= 0) return 0;
  const key = `fantasy.reminders.${gw.id}`;
  const row = await prisma.appSetting.findUnique({ where: { key } });
  const sent = new Set((row?.value as string[] | null) ?? []);
  // Only the most urgent stage that is due: a server that was asleep doesn't send both at once.
  const due = [...STAGES].reverse().find((s) => left <= s.ms);
  if (!due || sent.has(due.key)) return 0;
  STAGES.filter((s) => s.ms >= due.ms).forEach((s) => sent.add(s.key));
  const teams = await prisma.fantasyTeam.findMany({ where: { seasonId: season.id }, select: { userId: true } });
  await prisma.$transaction([
    prisma.appSetting.upsert({ where: { key }, create: { key, value: [...sent] }, update: { value: [...sent] } }),
    prisma.notification.createMany({ data: teams.map((t) => ({ userId: t.userId, type: 'DEADLINE', title: due.title(gw.name), body: due.body, link: '/my-team' })) }),
  ]);
  return teams.length;
}
