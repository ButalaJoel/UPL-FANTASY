/**
 * Brings a database that is already in use (the live site) up to date with data/upl-2026-27,
 * WITHOUT wiping accounts, fantasy teams or leagues. Safe to run again and again: it runs on every
 * server start, after the seed.
 *
 *   pnpm --filter @kiwanja/api db:sync-upl
 *
 * 1. Players: for each club with rows in players.csv, real players replace the placeholders
 *    ("NEC Keeper 1"). A placeholder becomes a real player of the same position, so fantasy teams
 *    that picked it keep a valid squad and their budget. Extra real players are added. Placeholders
 *    left over are deleted, or, if a fantasy team still holds one, marked unavailable.
 * 2. Fixtures: new results from fixtures.csv are stored as published results (scores only), kick-off
 *    times of matches not yet started are corrected, and missing matches are added.
 * 3. Gameweeks: a past gameweek whose matches all have results is started and finished, so the next
 *    gameweek can go live when its first match kicks off.
 * 4. Home grounds: filled in from clubs.csv for clubs that have none. A ground typed in Data Ops is kept.
 * 5. Set-piece takers: provisional picks from set-pieces.csv, only for clubs nobody has set in Data Ops.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startingPrices, type Position, type SeasonStats } from '@kiwanja/core';
import { PrismaClient } from '@prisma/client';
import { parseCsv } from './upl.js';

const DATA_DIR = process.env.UPL_DATA_DIR ?? join(dirname(fileURLToPath(import.meta.url)), '../../../data/upl-2026-27');
const read = (file: string) => parseCsv(readFileSync(join(DATA_DIR, file), 'utf8'));
const PRICE_RANGE: Record<Position, [number, number]> = { GK: [40, 55], DEF: [40, 60], MID: [45, 85], FWD: [45, 95] };
const eatToUtc = (date: string, time: string) => {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = (time || '16:00').split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh - 3, mm || 0));
};
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
/** Season totals from the official site, when players.csv has them (blank = not on the official list). */
const statsOf = (r: Record<string, string>) => {
  if (r.appearances === undefined || r.appearances === '') return null;
  const n = (k: string) => Number(r[k] || 0);
  return { goals: n('goals'), assists: n('assists'), yellowCards: n('yellow_cards'), redCards: n('red_cards'), appearances: n('appearances'), winPct: n('win_pct'), drawPct: n('draw_pct'), lossPct: n('loss_pct'), ownGoals: n('own_goals'), url: r.upl_url || null };
};

/** Grounds clubs.csv used to give. A club still on one of these moves to the current ground. */
const OLD_GROUNDS: Record<string, string> = { KIT: 'Rwamwanja Stadium, Kamwenge' };

const prisma = new PrismaClient();

async function main() {
  const season = await prisma.season.findFirst({ where: { isCurrent: true }, include: { competition: true } });
  if (!season || season.competition.origin !== 'IMPORTED') {
    console.log('sync-upl: no imported UPL season in this database, nothing to do.');
    return;
  }
  // The real UPL import has clubs named as in clubs.csv.
  const clubRows = read('clubs.csv');
  const dbClubs = await prisma.club.findMany();
  const lookup = new Map<string, (typeof dbClubs)[number]>();
  let grounds = 0;
  for (const r of clubRows) {
    const club = dbClubs.find((c) => norm(c.name) === norm(r.name));
    if (!club) continue;
    if (r.home_ground && club.stadium !== r.home_ground && (!club.stadium || club.stadium === OLD_GROUNDS[r.code])) {
      await prisma.club.update({ where: { id: club.id }, data: { stadium: r.home_ground } });
      club.stadium = r.home_ground;
      grounds++;
    }
    for (const key of [r.code, r.name, ...(r.also_known_as ?? '').split('|')]) if (key) lookup.set(norm(key), club);
  }
  const clubOf = (name: string) => lookup.get(norm(name));
  console.log(`sync-upl: clubs: ${grounds} home grounds filled in`);
  const source = await prisma.dataSource.findFirst({ where: { clubs: { some: {} } }, orderBy: { createdAt: 'asc' } }).catch(() => null);

  // 1. Players ---------------------------------------------------------------------------
  const byClub = new Map<string, Record<string, string>[]>();
  for (const r of read('players.csv')) {
    const club = clubOf(r.club);
    if (!club) {
      console.log(`sync-upl: unknown club "${r.club}", row skipped`);
      continue;
    }
    byClub.set(club.id, [...(byClub.get(club.id) ?? []), r]);
  }
  let renamed = 0;
  let created = 0;
  let updated = 0;
  let removed = 0;
  let parked = 0;
  for (const [clubId, rows] of byClub) {
    const existing = await prisma.player.findMany({ where: { clubId }, orderBy: [{ price: 'desc' }, { createdAt: 'asc' }] });
    const real = existing.filter((p) => p.origin !== 'SAMPLE');
    const placeholders = existing.filter((p) => p.origin === 'SAMPLE');
    for (const r of rows) {
      const position = r.position.toUpperCase() as Position;
      const shirtNumber = r.shirt_number ? Number(r.shirt_number) : null;
      const firstName = r.first_name ?? '';
      const lastName = r.last_name;
      const same = real.find((p) => norm(`${p.firstName} ${p.lastName}`) === norm(`${firstName} ${lastName}`));
      const seasonStats = statsOf(r);
      if (same) {
        const statsChanged = seasonStats && JSON.stringify(same.seasonStats) !== JSON.stringify(seasonStats);
        if (same.shirtNumber !== shirtNumber || same.position !== position || statsChanged) {
          // Position only changes while nobody holds the player, so squads stay valid.
          const held = same.position !== position ? await prisma.fantasySquadPlayer.count({ where: { playerId: same.id } }) : 0;
          if (held) console.log(`sync-upl: ${firstName} ${lastName} stays ${same.position} (in a fantasy team), the official list says ${position}`);
          await prisma.player.update({ where: { id: same.id }, data: { shirtNumber, ...(held ? {} : { position }), ...(statsChanged ? { seasonStats } : {}) } });
          updated++;
        }
        continue;
      }
      const i = placeholders.findIndex((p) => p.position === position);
      if (i >= 0) {
        const [ph] = placeholders.splice(i, 1);
        await prisma.player.update({
          where: { id: ph.id },
          data: { firstName, lastName, shirtNumber, nationality: r.nationality || null, origin: 'IMPORTED', sourceId: source?.id ?? ph.sourceId, status: 'AVAILABLE', statusNote: null, active: true, ...(seasonStats ? { seasonStats } : {}) },
        });
        real.push({ ...ph, firstName, lastName });
        renamed++;
        continue;
      }
      const [lo, hi] = PRICE_RANGE[position];
      const price = r.price ? Math.round(Number(r.price) * 10) : Math.round((lo + (hi - lo) * 0.25) / 5) * 5;
      const p = await prisma.player.create({
        data: { firstName, lastName, clubId, position, shirtNumber, price, nationality: r.nationality || null, origin: 'IMPORTED', sourceId: source?.id ?? null, ...(seasonStats ? { seasonStats } : {}) },
      });
      real.push(p);
      created++;
    }
    for (const ph of placeholders) {
      const held =
        (await prisma.fantasySquadPlayer.count({ where: { playerId: ph.id } })) +
        (await prisma.fantasyGameweekPick.count({ where: { playerId: ph.id } })) +
        (await prisma.matchEvent.count({ where: { OR: [{ playerId: ph.id }, { secondaryPlayerId: ph.id }] } })) +
        (await prisma.matchSquadEntry.count({ where: { playerId: ph.id } })) +
        (await prisma.fantasyTransfer.count({ where: { OR: [{ playerInId: ph.id }, { playerOutId: ph.id }] } }));
      if (held) {
        if (ph.status !== 'UNAVAILABLE') {
          await prisma.player.update({ where: { id: ph.id }, data: { status: 'UNAVAILABLE', statusNote: 'Not in the real squad. Transfer this player out.' } });
          parked++;
        }
      } else {
        await prisma.player.delete({ where: { id: ph.id } });
        removed++;
      }
    }
  }
  console.log(`sync-upl: players: ${renamed} placeholders became real players, ${created} added, ${updated} updated, ${removed} placeholders removed, ${parked} placeholders still in fantasy teams marked unavailable`);

  // 2. Fixtures ----------------------------------------------------------------------------
  const gameweeks = await prisma.gameweek.findMany({ where: { seasonId: season.id }, include: { fixtures: true }, orderBy: { number: 'asc' } });
  const fixtures = gameweeks.flatMap((g) => g.fixtures);
  // Calendar week (Monday, EAT) of a date -> gameweek holding fixtures in that week.
  const weekOf = (d: Date) => {
    const eat = new Date(d.getTime() + 3 * 3600_000);
    eat.setUTCHours(0, 0, 0, 0);
    eat.setUTCDate(eat.getUTCDate() - ((eat.getUTCDay() + 6) % 7));
    return eat.getTime();
  };
  const gwByWeek = new Map<number, (typeof gameweeks)[number]>();
  for (const g of gameweeks) for (const f of g.fixtures) gwByWeek.set(weekOf(f.kickoffAt), g);

  // Once the automatic import from upl.co.ug works, it decides kick-off times, not this file.
  const auto = (await prisma.appSetting.findUnique({ where: { key: 'resultsImport' } }))?.value as { enabled?: boolean; lastSuccessAt?: string | null } | undefined;
  const siteDecides = !!auto?.lastSuccessAt && auto.enabled !== false;

  let results = 0;
  let moved = 0;
  let added = 0;
  const touchedGw = new Set<string>();
  for (const r of read('fixtures.csv')) {
    const home = clubOf(r.home);
    const away = clubOf(r.away);
    if (!home || !away) continue;
    const kickoff = eatToUtc(r.date, r.kickoff_eat);
    const status = (r.status || 'scheduled').toLowerCase();
    // The same pairing meets twice a season: take the one closest in time.
    const candidates = fixtures.filter((f) => f.homeClubId === home.id && f.awayClubId === away.id);
    const f = candidates.sort((a, b) => Math.abs(a.kickoffAt.getTime() - kickoff.getTime()) - Math.abs(b.kickoffAt.getTime() - kickoff.getTime()))[0];
    const near = f && Math.abs(f.kickoffAt.getTime() - kickoff.getTime()) < 60 * 86400_000 ? f : null;
    if (!near) {
      const gw = gwByWeek.get(weekOf(kickoff));
      if (!gw) continue;
      const played = status === 'played';
      const done = new Date(kickoff.getTime() + 105 * 60_000);
      const nf = await prisma.fixture.create({
        data: {
          seasonId: season.id, competitionId: season.competitionId, gameweekId: gw.id, homeClubId: home.id, awayClubId: away.id, kickoffAt: kickoff,
          venue: r.venue || (played ? null : home.stadium), status: played ? 'PUBLISHED' : 'SCHEDULED',
          homeScore: played ? Number(r.home_goals) : 0, awayScore: played ? Number(r.away_goals) : 0,
          ...(played ? { startedAt: kickoff, finishedAt: done, completedAt: done, publishedAt: done, notes: 'Result imported from a public source. No match events recorded.' } : {}),
          origin: 'IMPORTED', sourceId: source?.id ?? null,
        },
      });
      fixtures.push(nf);
      touchedGw.add(gw.id);
      added++;
      continue;
    }
    if (near.status !== 'SCHEDULED') continue; // tracked or finished in Data Ops: leave it alone
    if (status === 'played' && r.home_goals !== '' && r.away_goals !== '') {
      const done = new Date(kickoff.getTime() + 105 * 60_000);
      await prisma.fixture.update({
        where: { id: near.id },
        data: { status: 'PUBLISHED', homeScore: Number(r.home_goals), awayScore: Number(r.away_goals), startedAt: kickoff, finishedAt: done, completedAt: done, publishedAt: done, notes: 'Result imported from a public source. No match events recorded.' },
      });
      if (near.gameweekId) touchedGw.add(near.gameweekId);
      results++;
    } else if (!siteDecides && status === 'scheduled' && near.kickoffAt.getTime() !== kickoff.getTime() && weekOf(near.kickoffAt) === weekOf(kickoff)) {
      await prisma.fixture.update({ where: { id: near.id }, data: { kickoffAt: kickoff } });
      moved++;
    } else if (!siteDecides && status === 'postponed') {
      await prisma.fixture.update({ where: { id: near.id }, data: { status: 'POSTPONED' } });
    }
  }
  console.log(`sync-upl: fixtures: ${results} results stored, ${moved} kick-off times corrected, ${added} matches added`);

  // Starting prices, once (FPL style, from this season's official stats). Later changes come from
  // transfers and from admins in Data Ops, so this never runs again unless the setting is deleted.
  const PRICING_KEY = 'upl.startingPrices.2026-27';
  if (!(await prisma.appSetting.findUnique({ where: { key: PRICING_KEY } }))) {
    const published = await prisma.fixture.findMany({ where: { seasonId: season.id, status: 'PUBLISHED' } });
    const club = new Map<string, { m: number; cs: number; w: number }>();
    for (const f of published) {
      for (const [id, gf, ga] of [[f.homeClubId, f.homeScore, f.awayScore], [f.awayClubId, f.awayScore, f.homeScore]] as const) {
        const c = club.get(id) ?? { m: 0, cs: 0, w: 0 };
        c.m++;
        if (ga === 0) c.cs++;
        if (gf > ga) c.w++;
        club.set(id, c);
      }
    }
    const all = await prisma.player.findMany({ where: { active: true, origin: 'IMPORTED' } });
    const prices = startingPrices(
      all.map((p) => {
        const c = club.get(p.clubId) ?? { m: 0, cs: 0, w: 0 };
        return { id: p.id, position: p.position as Position, stats: (p.seasonStats as SeasonStats | null) ?? null, clubMatches: c.m, clubCleanSheetRate: c.m ? c.cs / c.m : 0.25, clubWinRate: c.m ? c.w / c.m : 0.33 };
      }),
    );
    let changed = 0;
    for (const p of all) {
      const price = prices.get(p.id);
      if (price == null || price === p.price) continue;
      await prisma.player.update({ where: { id: p.id }, data: { price } });
      await prisma.playerPriceChange.create({ data: { playerId: p.id, oldPrice: p.price, newPrice: price, reason: 'Starting price from 2026/27 season stats' } });
      changed++;
    }
    await prisma.appSetting.create({ data: { key: PRICING_KEY, value: { at: new Date().toISOString(), players: all.length, changed } } });
    console.log(`sync-upl: starting prices set for ${all.length} players (${changed} changed)`);
  }

  // 3. Gameweeks ---------------------------------------------------------------------------
  const { startGameweek, maybeFinishGameweek } = await import('../src/services/gameweeks.js');
  const now = Date.now();
  for (const g of await prisma.gameweek.findMany({ where: { seasonId: season.id }, include: { fixtures: true }, orderBy: { number: 'asc' } })) {
    // Deadline is recomputed from the first kick-off, in case kick-off times moved.
    const first = g.fixtures.map((f) => f.kickoffAt.getTime()).sort((a, b) => a - b)[0];
    if (g.status === 'UPCOMING' && first && g.deadlineAt.getTime() !== first - 90 * 60_000) {
      await prisma.gameweek.update({ where: { id: g.id }, data: { deadlineAt: new Date(first - 90 * 60_000) } });
    }
    const allDone = g.fixtures.length > 0 && g.fixtures.every((f) => ['PUBLISHED', 'COMPLETED', 'FULL_TIME', 'POSTPONED', 'ABANDONED'].includes(f.status));
    if (!allDone || !first || first > now) continue;
    if (g.status === 'UPCOMING') {
      console.log(`sync-upl: ${g.name} is over (all results in): starting it so the next gameweek can go live`);
      await startGameweek(g.id, null);
    }
    await maybeFinishGameweek(g.id);
  }
  // 4. Match sheets: line-ups and events of matches nobody tracked live -------------------
  type Report = {
    date: string; home: string; away: string; source?: string; missing?: string;
    home_starters: number[]; home_bench: number[]; away_starters: number[]; away_bench: number[];
    events: { code: string; minute: number; side: 'HOME' | 'AWAY'; shirt: number; second?: number }[];
  };
  let reports: Report[] = [];
  try {
    reports = JSON.parse(readFileSync(join(DATA_DIR, 'match-reports.json'), 'utf8')).reports ?? [];
  } catch {
    reports = [];
  }
  const recorder = await prisma.user.findFirst({ where: { role: { in: ['SUPER_ADMIN', 'COMPETITION_ADMIN', 'MATCH_SUPERVISOR'] } }, orderBy: { createdAt: 'asc' } });
  const { onGameweekActivity: gwActivity } = await import('../src/services/gameweeks.js');
  const { recomputeFixture } = await import('../src/services/scoringPipeline.js');
  for (const rep of reports) {
    const home = clubOf(rep.home);
    const away = clubOf(rep.away);
    if (!home || !away || !recorder) continue;
    const day = eatToUtc(rep.date, '00:00');
    const fx = await prisma.fixture.findFirst({
      where: { homeClubId: home.id, awayClubId: away.id, kickoffAt: { gte: day, lt: new Date(day.getTime() + 86400_000) } },
      include: { _count: { select: { events: true, squad: true } } },
    });
    // Only a match that nobody has started tracking: never overwrite work done in Data Ops.
    if (!fx || fx.status !== 'SCHEDULED' || fx._count.events || fx._count.squad) continue;
    const players = { HOME: await prisma.player.findMany({ where: { clubId: home.id } }), AWAY: await prisma.player.findMany({ where: { clubId: away.id } }) };
    const byShirt = (side: 'HOME' | 'AWAY', n?: number) => (n == null ? undefined : players[side].find((p) => p.shirtNumber === n && p.status !== 'UNAVAILABLE'));
    const squad: { fixtureId: string; playerId: string; side: 'HOME' | 'AWAY'; isStarter: boolean; shirtNumber: number | null; position: Position }[] = [];
    for (const [side, starters, bench] of [['HOME', rep.home_starters, rep.home_bench], ['AWAY', rep.away_starters, rep.away_bench]] as const) {
      for (const [list, isStarter] of [[starters, true], [bench, false]] as const) {
        for (const n of list) {
          const p = byShirt(side, n);
          if (p) squad.push({ fixtureId: fx.id, playerId: p.id, side, isStarter, shirtNumber: p.shirtNumber, position: p.position as Position });
          else console.log(`sync-upl: ${rep.home} v ${rep.away}: no ${side === 'HOME' ? rep.home : rep.away} player with shirt ${n}`);
        }
      }
    }
    const t0 = fx.kickoffAt.getTime();
    const evs: { code: string; minute: number; side: 'HOME' | 'AWAY' | null; playerId: string | null; secondaryPlayerId: string | null }[] = [
      { code: 'MATCH_START', minute: 0, side: null, playerId: null, secondaryPlayerId: null },
    ];
    const timeline = [...rep.events].sort((a, b) => a.minute - b.minute);
    let halfDone = false;
    const half = () => {
      if (halfDone) return;
      halfDone = true;
      evs.push({ code: 'HALF_TIME', minute: 45, side: null, playerId: null, secondaryPlayerId: null }, { code: 'SECOND_HALF_START', minute: 45, side: null, playerId: null, secondaryPlayerId: null });
    };
    for (const e of timeline) {
      if (e.minute > 45) half();
      const p = byShirt(e.side, e.shirt);
      if (!p) continue;
      evs.push({ code: e.code, minute: e.minute, side: e.side, playerId: p.id, secondaryPlayerId: byShirt(e.side, e.second)?.id ?? null });
    }
    half();
    evs.push({ code: 'FULL_TIME', minute: 90, side: null, playerId: null, secondaryPlayerId: null });
    const done = new Date(t0 + 110 * 60_000);
    const note = `Loaded from the official match sheet${rep.source ? ` (${rep.source})` : ''}.${rep.missing ? ` Still to add: ${rep.missing}` : ''}`;
    await prisma.$transaction(async (tx) => {
      await tx.matchSquadEntry.createMany({ data: squad, skipDuplicates: true });
      for (const [i, e] of evs.entries()) {
        const at = new Date(t0 + (e.minute + (e.minute > 45 || e.code === 'SECOND_HALF_START' ? 15 : 0)) * 60_000); // 15 min half-time
        const ev = await tx.matchEvent.create({
          data: { ...e, fixtureId: fx.id, sequence: i + 1, status: 'VERIFIED', origin: 'IMPORTED', sourceId: source?.id ?? null, recordedById: recorder.id, clientEventId: `upl-sheet-${fx.id}-${i}`, clientRecordedAt: at, verifiedAt: new Date() },
        });
        await tx.eventVerification.create({ data: { eventId: ev.id, decision: 'AUTO', note: 'Official match sheet' } });
      }
      await tx.fixture.update({ where: { id: fx.id }, data: { status: 'COMPLETED', startedAt: new Date(t0), finishedAt: done, completedAt: done, notes: note } });
    });
    if (fx.gameweekId) await gwActivity(fx.gameweekId);
    await recomputeFixture(fx.id);
    console.log(`sync-upl: ${rep.home} v ${rep.away}: loaded ${squad.length} players and ${evs.length} events from the match sheet (completed, ready to publish in Data Ops)`);
  }

  // 5. Analysts: the demo analysts are assigned to every match of the next gameweek that has none.
  const next = await prisma.gameweek.findFirst({ where: { seasonId: season.id, status: { in: ['UPCOMING', 'LIVE'] } }, orderBy: { number: 'asc' }, include: { fixtures: { include: { assignments: true } } } });
  const analysts = await prisma.user.findMany({ where: { role: 'MATCH_ANALYST' }, orderBy: { email: 'asc' }, take: 2 });
  if (next && analysts.length) {
    const open = next.fixtures.filter((f) => !f.assignments.length);
    await prisma.analystAssignment.createMany({
      data: open.flatMap((f) => analysts.map((a, i) => ({ fixtureId: f.id, userId: a.id, role: i === 0 ? ('PRIMARY' as const) : ('VERIFIER' as const) }))),
      skipDuplicates: true,
    });
    if (open.length) console.log(`sync-upl: analysts assigned to ${open.length} matches in ${next.name}`);
  }

  // 6. Set-piece takers: provisional picks for clubs nobody has set in Data Ops yet.
  const { applyProvisionalSetPieces } = await import('../src/services/fantasyHub.js');
  const names = (s?: string) => (s ?? '').split('|').map((n) => n.trim()).filter(Boolean);
  const takers = await applyProvisionalSetPieces(
    read('set-pieces.csv').flatMap((r) => {
      const club = clubOf(r.club);
      return club ? [{ clubId: club.id, penalties: names(r.penalties), freeKicks: names(r.free_kicks), corners: names(r.corners), note: r.note || null }] : [];
    }),
  );
  console.log(`sync-upl: set-piece takers: ${takers.filled} clubs provisional, ${takers.kept} set in Data Ops${takers.missing.length ? `, not found: ${takers.missing.join(', ')}` : ''}`);
  const savedPrizes = await prisma.appSetting.findUnique({ where: { key: 'fantasy.prizes' } });
  console.log(`sync-upl: prizes: ${savedPrizes ? 'using the list saved in Data Ops' : 'using the built-in list'}`);
  console.log('sync-upl: done');
}

main()
  .catch((e) => {
    // Never stop the server from starting because of this.
    console.error('sync-upl failed:', e);
  })
  .finally(() => prisma.$disconnect());
