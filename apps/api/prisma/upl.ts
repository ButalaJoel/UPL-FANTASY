/**
 * Loads the real Uganda Premier League 2026/27 season from the CSV files in data/upl-2026-27.
 *
 * - Clubs and fixtures are origin IMPORTED and linked to a data source built from sources.json.
 * - Played matches are stored as published results (scores only, no events), so they show in
 *   fixtures and tables but give no fantasy points.
 * - Gameweeks are calendar weeks (Monday to Sunday, East Africa Time) that contain matches. A week
 *   where every match is played is locked; fantasy starts at the first week with a match to play.
 *   A club playing twice in a week is a double gameweek.
 * - A scheduled match with no venue is shown at the home club's ground, if clubs.csv has one.
 * - Clubs with no rows in players.csv get 18 placeholder players (origin SAMPLE), priced by us from
 *   the club's points per game. Real players without a price are priced from their season stats
 *   (goals, assists, appearances) and club strength. Prices are a game setting, not real data.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Position } from '@kiwanja/core';
import type { Prisma, PrismaClient } from '@prisma/client';

const DATA_DIR = process.env.UPL_DATA_DIR ?? join(dirname(fileURLToPath(import.meta.url)), '../../../data/upl-2026-27');
const EAT_OFFSET_H = 3;
/** Line-ups lock this long before the first kick-off of a gameweek. */
const DEADLINE_BEFORE_MIN = 90;

/** Minimal CSV reader: header row, commas, double-quoted fields with "" escapes. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') (field += '"'), i++;
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') row.push(field), (field = '');
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) row.push(field), rows.push(row);
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (!header) return [];
  const keys = header.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

const read = (file: string) => parseCsv(readFileSync(join(DATA_DIR, file), 'utf8'));

/** "2026-12-01" + "16:00" in East Africa Time -> UTC Date. */
function eatToUtc(date: string, time: string) {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = (time || '16:00').split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh)) throw new Error(`Bad date/time "${date} ${time}"`);
  return new Date(Date.UTC(y, m - 1, d, hh - EAT_OFFSET_H, mm || 0));
}
/** Monday of the EAT calendar week the date falls in, as yyyy-mm-dd. */
function weekKey(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

const POSITIONS: Position[] = ['GK', 'DEF', 'MID', 'FWD'];
const PLACEHOLDER_SHAPE: [Position, number, string, [number, number]][] = [
  ['GK', 3, 'Keeper', [40, 55]],
  ['DEF', 6, 'Defender', [40, 60]],
  ['MID', 6, 'Midfielder', [45, 85]],
  ['FWD', 3, 'Forward', [45, 95]],
];

export async function loadUplSeason(prisma: PrismaClient, placeholderSourceId: string) {
  const meta = JSON.parse(readFileSync(join(DATA_DIR, 'sources.json'), 'utf8'));
  const clubRows = read('clubs.csv');
  const fixtureRows = read('fixtures.csv');
  const playerRows = read('players.csv');
  console.log(`Loading ${meta.season}: ${clubRows.length} clubs, ${fixtureRows.length} fixtures, ${playerRows.length} players from ${DATA_DIR}`);

  const source = await prisma.dataSource.create({
    data: { name: meta.dataSource.name, kind: meta.dataSource.kind, attribution: meta.dataSource.attribution, notes: meta.dataSource.notes, url: Object.values(meta.sources as Record<string, { urls: string[] }>)[0]?.urls[0] ?? null },
  });
  const competition = await prisma.competition.create({ data: { name: 'Uganda Premier League', shortName: 'UPL', origin: 'IMPORTED' } });

  // Clubs ------------------------------------------------------------------------------
  const clubs = new Map<string, { id: string; code: string; ground: string | null }>();
  const lookup = new Map<string, { id: string; code: string; ground: string | null }>();
  for (const r of clubRows) {
    if (!r.code || !r.name) throw new Error(`clubs.csv: every club needs a code and a name (${JSON.stringify(r)})`);
    const club = await prisma.club.create({
      data: { name: r.name, shortName: r.code.toUpperCase(), city: r.city || null, stadium: r.home_ground || null, primaryColor: r.primary_color || '#0E7C66', secondaryColor: r.secondary_color || '#FFFFFF', origin: 'IMPORTED', sourceId: source.id },
    });
    const ref = { id: club.id, code: club.shortName, ground: club.stadium };
    clubs.set(club.id, ref);
    for (const key of [r.code, r.name, ...(r.also_known_as ?? '').split('|')]) if (key) lookup.set(key.trim().toLowerCase(), ref);
  }
  const clubOf = (name: string, where: string) => {
    const c = lookup.get(name.trim().toLowerCase());
    if (!c) throw new Error(`${where}: unknown club "${name}". Use a code, name or also_known_as value from clubs.csv.`);
    return c;
  };

  // Fixtures and gameweeks ----------------------------------------------------------------
  type Row = { home: string; away: string; kickoff: Date; week: string; played: boolean; postponed: boolean; hg: number; ag: number; venue: string | null; line: number };
  const fixtures: Row[] = fixtureRows.map((r, i) => {
    const where = `fixtures.csv line ${i + 2}`;
    const status = (r.status || 'scheduled').toLowerCase();
    const played = status === 'played';
    if (played && (r.home_goals === '' || r.away_goals === '')) throw new Error(`${where}: a played match needs home_goals and away_goals`);
    const homeClub = clubOf(r.home, where);
    const home = homeClub.id;
    const away = clubOf(r.away, where).id;
    if (home === away) throw new Error(`${where}: a club cannot play itself`);
    return { home, away, kickoff: eatToUtc(r.date, r.kickoff_eat), week: weekKey(r.date), played, postponed: status === 'postponed', hg: Number(r.home_goals || 0), ag: Number(r.away_goals || 0), venue: r.venue || (played ? null : homeClub.ground), line: i + 2 };
  });
  fixtures.sort((a, b) => a.kickoff.getTime() - b.kickoff.getTime());
  const weeks = [...new Set(fixtures.map((f) => f.week))].sort();
  const played = fixtures.filter((f) => f.played).length;
  const firstDate = fixtures[0]?.kickoff ?? new Date();
  const season = await prisma.season.create({ data: { competitionId: competition.id, name: '2026/27', startDate: firstDate, endDate: new Date('2027-06-30'), isCurrent: true } });

  const gameweeks = [];
  let firstOpen = -1;
  for (const [i, week] of weeks.entries()) {
    const inWeek = fixtures.filter((f) => f.week === week);
    const done = inWeek.every((f) => f.played || f.postponed);
    if (!done && firstOpen < 0) firstOpen = i;
    const deadlineAt = new Date(inWeek[0].kickoff.getTime() - DEADLINE_BEFORE_MIN * 60_000);
    const gw = await prisma.gameweek.create({ data: { seasonId: season.id, number: i + 1, name: `Gameweek ${i + 1}`, deadlineAt, status: done ? 'LOCKED' : 'UPCOMING', lockedAt: done ? new Date() : null } });
    gameweeks.push(gw);
    await prisma.fixture.createMany({
      data: inWeek.map((f): Prisma.FixtureCreateManyInput => ({
        seasonId: season.id,
        competitionId: competition.id,
        gameweekId: gw.id,
        homeClubId: f.home,
        awayClubId: f.away,
        kickoffAt: f.kickoff,
        venue: f.venue,
        status: f.played ? 'PUBLISHED' : f.postponed ? 'POSTPONED' : 'SCHEDULED',
        homeScore: f.played ? f.hg : 0,
        awayScore: f.played ? f.ag : 0,
        ...(f.played ? { startedAt: f.kickoff, finishedAt: new Date(f.kickoff.getTime() + 105 * 60_000), completedAt: new Date(f.kickoff.getTime() + 105 * 60_000), publishedAt: new Date(f.kickoff.getTime() + 105 * 60_000) } : {}),
        origin: 'IMPORTED',
        sourceId: source.id,
        notes: f.played ? 'Result imported from a public source. No match events recorded.' : null,
      })),
    });
  }
  if (firstOpen < 0) throw new Error('fixtures.csv has no match left to play, so fantasy has no gameweek to start. Add the next published fixtures.');
  console.log(`  ${played} results in gameweeks 1-${firstOpen}, ${fixtures.length - played} matches to come from gameweek ${firstOpen + 1} (${gameweeks.length} gameweeks)`);

  // Players -------------------------------------------------------------------------------
  // Club strength (points per game, 0..1) drives placeholder prices.
  const pts = new Map<string, { p: number; pts: number }>();
  for (const f of fixtures.filter((x) => x.played)) {
    for (const [club, gf, ga] of [[f.home, f.hg, f.ag], [f.away, f.ag, f.hg]] as const) {
      const s = pts.get(club) ?? { p: 0, pts: 0 };
      s.p += 1;
      s.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
      pts.set(club, s);
    }
  }
  const strength = (clubId: string) => {
    const s = pts.get(clubId);
    return s && s.p ? s.pts / s.p / 3 : 0.4;
  };

  const real: Prisma.PlayerCreateManyInput[] = [];
  const withSquad = new Set<string>();
  for (const [i, r] of playerRows.entries()) {
    const where = `players.csv line ${i + 2}`;
    const club = clubOf(r.club, where);
    const position = r.position.toUpperCase() as Position;
    if (!POSITIONS.includes(position)) throw new Error(`${where}: position must be GK, DEF, MID or FWD`);
    if (!r.last_name) throw new Error(`${where}: last_name is required`);
    const [lo, hi] = PLACEHOLDER_SHAPE.find((s) => s[0] === position)![3];
    // No price given: set one from this season's goals, assists and appearances plus club strength.
    const n = (k: string) => Number(r[k] || 0);
    const involvement = position === 'GK' || position === 'DEF' ? n('goals') * 2 + n('assists') : n('goals') + n('assists') * 0.6;
    const quality = Math.min(1, 0.3 * strength(club.id) + 0.3 * Math.min(1, n('appearances') / 12) + 0.4 * Math.min(1, involvement / 6));
    const price = r.price ? Math.round(Number(r.price) * 10) : Math.round((lo + (hi - lo) * quality) / 5) * 5;
    real.push({ firstName: r.first_name ?? '', lastName: r.last_name, clubId: club.id, position, shirtNumber: r.shirt_number ? Number(r.shirt_number) : null, price, nationality: r.nationality || null, origin: 'IMPORTED', sourceId: source.id });
    withSquad.add(club.id);
  }
  if (real.length) await prisma.player.createMany({ data: real });

  const placeholders: Prisma.PlayerCreateManyInput[] = [];
  for (const club of clubs.values()) {
    if (withSquad.has(club.id)) continue;
    const s = strength(club.id);
    let shirt = 2;
    for (const [position, count, label, [lo, hi]] of PLACEHOLDER_SHAPE) {
      for (let n = 0; n < count; n++) {
        // The first player in each position is the "star"; stronger clubs cost more.
        const quality = 0.55 * s + 0.45 * (count === 1 ? 1 : 1 - n / (count - 1));
        placeholders.push({
          firstName: '',
          lastName: `${club.code} ${label} ${n + 1}`,
          clubId: club.id,
          position,
          shirtNumber: position === 'GK' ? [1, 18, 30][n] : shirt++,
          price: Math.round((lo + (hi - lo) * quality) / 5) * 5,
          statusNote: 'Placeholder until the real squad is entered',
          origin: 'SAMPLE',
          sourceId: placeholderSourceId,
        });
      }
    }
  }
  if (placeholders.length) await prisma.player.createMany({ data: placeholders });
  console.log(`  ${real.length} real players, ${placeholders.length} placeholder players for ${clubs.size - withSquad.size} clubs without a squad`);

  return { season, competition, gameweeks, firstOpen };
}
