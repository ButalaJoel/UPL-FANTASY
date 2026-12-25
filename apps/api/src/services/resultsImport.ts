/**
 * Keeps UPL fixtures, results and match sheets up to date from the official website (upl.co.ug).
 *
 * The site runs the SportsPress plugin, whose public API lists every match of the season
 * (/wp-json/sportspress/v2/events). Each run:
 *
 * 1. Fixtures: adds newly published matches and corrects dates, kick-off times and venues of
 *    matches that have not been played.
 * 2. Gameweeks: starts every gameweek whose deadline has passed, so line-ups lock on time.
 * 3. Results: stores the final score, then loads the official match sheet (line-ups, goals,
 *    assists, cards, substitutions), which is where fantasy points come from. A sheet that agrees
 *    with the final score and has no gaps is published. One with gaps is left COMPLETED, with a
 *    note saying what is missing, for an admin to finish in Data Ops.
 *
 * It never touches a match that somebody is tracking or has corrected in Data Ops, and it never
 * makes up scores or events: anything the site does not say is reported as missing.
 *
 * The server can be restarted at any moment (every deploy), so each match is saved as it is done and
 * a match that was cut off half way is finished by the next run.
 */
import type { Position, Side } from '@kiwanja/core';
import type { Fixture, MatchEvent, Player } from '@prisma/client';
import { prisma } from '../db.js';
import { STATS_AS_OF, applyDiscipline } from './discipline.js';
import { maybeFinishGameweek, startDueGameweeks } from './gameweeks.js';
import { decodeEntities, htmlToText, type Fetcher } from './newsImport.js';
import { recomputeFixture } from './scoringPipeline.js';

const API = 'https://upl.co.ug/wp-json/sportspress/v2';
/** Ids of "Uganda Premier League" and "2026/27" on upl.co.ug. */
const LEAGUE = Number(process.env.UPL_LEAGUE_ID ?? 6);
const SEASON = Number(process.env.UPL_SEASON_ID ?? 415);
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const DEADLINE_BEFORE_MIN = 90;
/** A score is taken as final this long after kick-off (the site may show running scores). */
const FINAL_AFTER = 120 * MIN;
/** Sheets are looked for up to this long after the match. */
const SHEET_WINDOW = 30 * DAY;
/** Results from before this have been covered by the imported season totals: no sheets needed. */
const SHEETS_FROM = new Date('2026-12-07T21:00:00Z');
/** Raise this when the parser improves, to read incomplete sheets again. */
const PARSER = 2;
const PRICE_RANGE: Record<Position, [number, number]> = { GK: [40, 55], DEF: [40, 60], MID: [45, 85], FWD: [45, 95] };
/** Player positions on upl.co.ug. */
const POSITION_OF: Record<string, Position> = { '2': 'GK', '3': 'DEF', '4': 'MID', '5': 'FWD' };
const RESULT_NOTE = 'Result imported from a public source. No match events recorded.';

// ---------- settings ----------

export interface ResultsRun {
  at: string;
  ok: boolean;
  matches: number;
  added: number;
  moved: number;
  results: number;
  sheets: number;
  incomplete: number;
  error?: string;
}
export interface ResultsImportSettings {
  enabled: boolean;
  lastRun: ResultsRun | null;
  /** When a run last succeeded: from then on the site, not fixtures.csv, decides kick-off times. */
  lastSuccessAt: string | null;
  /** fixture id -> version of the sheet that was loaded, so an unchanged one is not read again. */
  sheets: Record<string, string>;
}
export const RESULTS_SETTINGS_KEY = 'resultsImport';
const DEFAULTS: ResultsImportSettings = { enabled: true, lastRun: null, lastSuccessAt: null, sheets: {} };

export async function getResultsSettings(): Promise<ResultsImportSettings> {
  const row = await prisma.appSetting.findUnique({ where: { key: RESULTS_SETTINGS_KEY } });
  return { ...DEFAULTS, ...((row?.value ?? {}) as Partial<ResultsImportSettings>) };
}
export async function saveResultsSettings(patch: Partial<ResultsImportSettings>, userId?: string) {
  const next = { ...(await getResultsSettings()), ...patch };
  await prisma.appSetting.upsert({
    where: { key: RESULTS_SETTINGS_KEY },
    create: { key: RESULTS_SETTINGS_KEY, value: next as object, updatedById: userId ?? null },
    update: { value: next as object, ...(userId ? { updatedById: userId } : {}) },
  });
  return next;
}

// ---------- reading the website ----------

export interface OfficialMatch {
  id: number;
  home: string;
  away: string;
  kickoffAt: Date;
  score: [number, number] | null;
  venueId: number | null;
  link: string;
  modified: string;
}

/** The list of matches. Rows that cannot be read are left out. */
export function parseMatches(json: unknown): OfficialMatch[] {
  if (!Array.isArray(json)) throw new Error('Unexpected reply from the matches API');
  const out: OfficialMatch[] = [];
  for (const e of json) {
    if (!(e.leagues ?? []).includes(LEAGUE) || !(e.seasons ?? []).includes(SEASON)) continue;
    const names = htmlToText(String(e.title?.rendered ?? '')).split(/\s+vs?\.?\s+/i);
    const kickoffAt = new Date(`${e.date_gmt}Z`);
    if (names.length !== 2 || Number.isNaN(kickoffAt.getTime())) continue;
    kickoffAt.setUTCSeconds(0, 0); // the site's seconds are only there to order the list
    const r = Array.isArray(e.main_results) ? e.main_results.map((x: unknown) => String(x).trim()) : [];
    const score = r.length === 2 && r.every((x: string) => /^\d{1,2}$/.test(x)) ? ([Number(r[0]), Number(r[1])] as [number, number]) : null;
    out.push({ id: Number(e.id), home: names[0], away: names[1], kickoffAt, score, venueId: Number(e.venues?.[0]) || null, link: String(e.link ?? ''), modified: String(e.modified_gmt ?? '') });
  }
  return out;
}

/** "2 (60', 72')" -> two entries. Minutes the site does not give are null. "45+2'" counts as 45. */
export function parseTimes(value: unknown): (number | null)[] {
  const s = decodeEntities(String(value ?? '')).trim();
  const count = Number(/^\d+/.exec(s)?.[0] ?? 0);
  const inside = /\(([^)]*)\)/.exec(s)?.[1] ?? '';
  const minutes = [...inside.matchAll(/(\d+)(?:\s*\+\s*\d+)?/g)].map((m) => Math.min(90, Number(m[1])));
  return Array.from({ length: count }, (_, i) => minutes[i] ?? null);
}

export interface SheetPlayer {
  id: number;
  shirt: number | null;
  position: Position | null;
  starter: boolean;
  /** The player this one came on for. */
  cameOnFor: number | null;
  goals: (number | null)[];
  assists: (number | null)[];
  ownGoals: (number | null)[];
  yellows: (number | null)[];
  reds: (number | null)[];
}
export interface Sheet {
  sides: Record<Side, SheetPlayer[]>;
  /** First-half goals, when given. */
  half: [number, number] | null;
}

/** The match sheet in one event of the API. */
export function parseSheet(e: { teams?: unknown[]; performance?: Record<string, Record<string, Record<string, unknown>>>; results?: Record<string, Record<string, unknown>> }): Sheet {
  const [home, away] = (e.teams ?? []).map(String);
  const side = (team: string): SheetPlayer[] =>
    Object.entries(e.performance?.[team] ?? {})
      .filter(([id, p]) => Number(id) > 0 && p && ['lineup', 'sub'].includes(String(p.status)))
      .map(([id, p]) => {
        const pos = Array.isArray(p.position) ? p.position[0] : p.position;
        return {
          id: Number(id),
          shirt: /^\d+$/.test(String(p.number ?? '')) ? Number(p.number) : null,
          position: POSITION_OF[String(pos)] ?? null,
          starter: p.status === 'lineup',
          cameOnFor: p.status === 'sub' && Number(p.sub) > 0 ? Number(p.sub) : null,
          goals: parseTimes(p.goals),
          assists: parseTimes(p.assists),
          ownGoals: parseTimes(p.owngoals),
          yellows: parseTimes(p.yellowcards),
          reds: parseTimes(p.redcards),
        };
      });
  const first = [home, away].map((t) => String(e.results?.[t]?.firsthalf ?? ''));
  return { sides: { HOME: side(home), AWAY: side(away) }, half: first.every((x) => /^\d+$/.test(x)) ? [Number(first[0]), Number(first[1])] : null };
}

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** The rows of the match page's timeline: a minute and the text beside it. */
export function timelineRows(html: string) {
  return [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].flatMap(([, row]) => {
    const text = decodeEntities(row.replace(/<[^>]+>/g, ' '));
    const minute = /(\d{1,3})(?:\s*\+\s*\d+)?\s*['’′]/.exec(text);
    return minute ? [{ minute: Math.min(90, Number(minute[1])), text: ` ${plain(text)} ` }] : [];
  });
}
/** When `on` replaced `off`: the only timeline row that names both. Null if there is none, or more than one. */
export function subMinute(rows: ReturnType<typeof timelineRows>, on: string, off: string) {
  const has = (t: string, name: string) => !!plain(name) && t.includes(` ${plain(name)} `);
  const minutes = new Set(rows.filter((r) => has(r.text, on) && has(r.text, off)).map((r) => r.minute));
  return minutes.size === 1 ? [...minutes][0] : null;
}

const defaultFetch: Fetcher = (url) => fetch(url, { headers: { 'User-Agent': 'UPLFantasyResults/1.0 (+https://upl-fantasy.onrender.com)' }, signal: AbortSignal.timeout(30_000) });

// ---------- the run ----------

let running: Promise<ResultsRun | null> | null = null;

/** One update. Runs never overlap. Does nothing in a database without the real UPL season. */
export function runResultsImport(opts: { force?: boolean; fetcher?: Fetcher; now?: Date; pauseMs?: number } = {}) {
  running ??= guarded(opts).finally(() => (running = null));
  return running;
}

type Opts = NonNullable<Parameters<typeof runResultsImport>[0]>;

async function guarded(opts: Opts): Promise<ResultsRun | null> {
  const settings = await getResultsSettings();
  if (!settings.enabled && !opts.force) return null;
  const run: ResultsRun = { at: new Date().toISOString(), ok: true, matches: 0, added: 0, moved: 0, results: 0, sheets: 0, incomplete: 0 };
  const sheets = { ...settings.sheets };
  try {
    if (!(await doImport(opts, run, sheets))) return null;
  } catch (e) {
    run.ok = false;
    run.error = (e as Error).message.slice(0, 200);
  }
  await saveResultsSettings({ lastRun: run, sheets, ...(run.ok ? { lastSuccessAt: run.at } : {}) });
  console.log(
    run.ok
      ? `results-import: ${run.matches} matches on the site; ${run.added} added, ${run.moved} rescheduled, ${run.results} results, ${run.sheets} match sheets (${run.incomplete} with gaps)`
      : `results-import failed: ${run.error}`,
  );
  return run;
}

type FixtureRow = Fixture & { events: Pick<MatchEvent, 'origin' | 'version'>[]; _count: { squad: number } };
const withWork = { events: { select: { origin: true, version: true } }, _count: { select: { squad: true } } } as const;

async function doImport(opts: Opts, run: ResultsRun, sheets: Record<string, string>) {
  const now = opts.now ?? new Date();
  const get = opts.fetcher ?? defaultFetch;
  const pause = opts.pauseMs ?? 700;
  const season = await prisma.season.findFirst({ where: { isCurrent: true }, include: { competition: true } });
  if (!season || season.competition.origin !== 'IMPORTED') return false;

  const read = async (url: string) => {
    if (pause) await new Promise((r) => setTimeout(r, pause));
    // The site drops a connection now and then: try three times before giving up.
    for (let attempt = 1; ; attempt++) {
      try {
        const r = await get(url);
        if (!r.ok) throw new Error(`HTTP ${r.status} from ${url.split('?')[0]}`);
        return await r.text();
      } catch (e) {
        if (attempt === 3) throw e;
        await new Promise((r) => setTimeout(r, pause * 5 * attempt));
      }
    }
  };
  const json = async (path: string) => JSON.parse(await read(`${API}/${path}`));

  // The season's matches.
  const official: OfficialMatch[] = [];
  for (let page = 1; page <= 10; page++) {
    const rows = await json(`events?seasons=${SEASON}&leagues=${LEAGUE}&per_page=100&page=${page}&_fields=id,date_gmt,modified_gmt,link,title,leagues,seasons,venues,main_results`);
    official.push(...parseMatches(rows));
    if (rows.length < 100) break;
  }
  run.matches = official.length;
  if (!official.length) throw new Error('The site returned no matches for this season');
  official.sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime() || a.id - b.id);

  const clubs = new Map((await prisma.club.findMany()).map((c) => [plain(c.name), c]));
  const venues = await venueNames(official.filter((m) => !m.score).map((m) => m.venueId), json);

  // 1. Fixtures
  const fixtures: FixtureRow[] = await prisma.fixture.findMany({ where: { seasonId: season.id }, include: withWork });
  const pairs: { m: OfficialMatch; f: FixtureRow }[] = [];
  const taken = new Set<string>();
  const touched = new Set<string>(); // gameweeks that may now be over
  const sourceId = fixtures.find((f) => f.sourceId)?.sourceId ?? null;
  for (const m of official) {
    const home = clubs.get(plain(m.home));
    const away = clubs.get(plain(m.away));
    if (!home || !away) {
      console.log(`results-import: unknown club in "${m.home} v ${m.away}", match skipped`);
      continue;
    }
    // A pairing at one ground happens once a season.
    let f = fixtures.find((x) => x.homeClubId === home.id && x.awayClubId === away.id && !taken.has(x.id));
    const venue = m.venueId ? venues.get(m.venueId) ?? null : null;
    if (!f) {
      const gameweekId = await gameweekFor(season.id, m.kickoffAt);
      f = await prisma.fixture.create({
        data: { seasonId: season.id, competitionId: season.competitionId, gameweekId, homeClubId: home.id, awayClubId: away.id, kickoffAt: m.kickoffAt, venue: venue ?? home.stadium, origin: 'IMPORTED', sourceId },
        include: withWork,
      });
      fixtures.push(f);
      run.added++;
    } else if ((f.status === 'SCHEDULED' || f.status === 'POSTPONED') && !f.events.length) {
      const moved = f.kickoffAt.getTime() !== m.kickoffAt.getTime();
      const data = {
        ...(moved ? { kickoffAt: m.kickoffAt } : {}),
        ...(moved && f.status === 'POSTPONED' ? { status: 'SCHEDULED' as const } : {}),
        ...(venue && venue !== f.venue ? { venue } : {}),
        ...(moved && weekOf(f.kickoffAt) !== weekOf(m.kickoffAt) ? { gameweekId: await gameweekFor(season.id, m.kickoffAt, f.gameweekId) } : {}),
      };
      if (data.gameweekId && f.gameweekId && data.gameweekId !== f.gameweekId) touched.add(f.gameweekId);
      if (Object.keys(data).length) f = Object.assign(f, await prisma.fixture.update({ where: { id: f.id }, data }));
      if (moved) run.moved++;
    }
    taken.add(f.id);
    pairs.push({ m, f });
  }

  // 2. Gameweeks: deadlines follow the first kick-off; those that have passed lock the line-ups.
  await refreshDeadlines(season.id);
  await startDueGameweeks(now);

  await finishInterrupted(season.id);

  // 3. Results and match sheets, oldest first (suspensions depend on the order)
  for (const { m, f } of pairs) {
    if (!m.score || now.getTime() < m.kickoffAt.getTime() + FINAL_AFTER) continue;
    const imported = f.events.every((e) => e.origin === 'IMPORTED' && e.version === 1);
    const scoreOnly = !f.events.length && (f.status === 'SCHEDULED' || (f.status === 'PUBLISHED' && f.origin === 'IMPORTED'));
    const unfinished = f.status === 'COMPLETED' && f.events.length > 0 && imported;
    if (!scoreOnly && !unfinished) continue; // tracked, corrected or already published in Data Ops

    if (scoreOnly && (f.status === 'SCHEDULED' || f.homeScore !== m.score[0] || f.awayScore !== m.score[1])) {
      const done = new Date(m.kickoffAt.getTime() + 105 * MIN);
      await prisma.fixture.update({
        where: { id: f.id },
        data: { status: 'PUBLISHED', homeScore: m.score[0], awayScore: m.score[1], startedAt: m.kickoffAt, finishedAt: done, completedAt: done, publishedAt: done, notes: RESULT_NOTE },
      });
      if (f.gameweekId) touched.add(f.gameweekId);
      run.results++;
    }

    const version = `${PARSER}:${m.modified}`;
    if (m.kickoffAt < SHEETS_FROM || now.getTime() - m.kickoffAt.getTime() > SHEET_WINDOW || sheets[f.id] === version) continue;
    try {
      const sheet = parseSheet(await json(`events/${m.id}?_fields=id,teams,results,performance`));
      // No line-ups yet: keep the score and look again when the site updates the match.
      const complete = sheet.sides.HOME.filter((p) => p.starter).length && sheet.sides.AWAY.filter((p) => p.starter).length ? await loadSheet(f, m, sheet, { json, read, sourceId }) : null;
      sheets[f.id] = version;
      await saveResultsSettings({ sheets });
      if (complete === null) continue;
      run.sheets++;
      if (!complete) run.incomplete++;
      if (f.gameweekId) touched.add(f.gameweekId);
    } catch (e) {
      // One bad sheet never stops the rest. The score stays and the next run tries again.
      console.log(`results-import: ${m.home} v ${m.away}: match sheet not loaded: ${(e as Error).message}`);
    }
  }
  for (const id of touched) await maybeFinishGameweek(id);
  return true;
}

async function venueNames(ids: (number | null)[], json: (path: string) => Promise<unknown>) {
  const want = [...new Set(ids.filter((x): x is number => !!x))];
  if (!want.length) return new Map<number, string>();
  const rows = (await json(`venues?include=${want.join(',')}&per_page=100&_fields=id,name`)) as { id: number; name: string }[];
  return new Map(rows.map((v) => [v.id, htmlToText(v.name)]));
}

// ---------- gameweeks ----------

/** Monday of the calendar week (East Africa Time). */
function weekOf(d: Date) {
  const eat = new Date(d.getTime() + 3 * 60 * MIN);
  eat.setUTCHours(0, 0, 0, 0);
  eat.setUTCDate(eat.getUTCDate() - ((eat.getUTCDay() + 6) % 7));
  return eat.getTime();
}

/**
 * The gameweek for a match: the one covering its calendar week. A week after the last gameweek gets
 * a new one; a week with none in between joins the next gameweek. A match never joins a gameweek
 * that has already started unless it is already in it.
 */
async function gameweekFor(seasonId: string, kickoffAt: Date, currentId: string | null = null) {
  const gws = (await prisma.gameweek.findMany({ where: { seasonId }, include: { fixtures: { select: { kickoffAt: true } } }, orderBy: { number: 'asc' } })).map((g) => ({
    ...g,
    weeks: g.fixtures.map((f) => weekOf(f.kickoffAt)),
    // The deadline stays in the gameweek's own week even if a match has moved away.
    week: weekOf(g.deadlineAt),
  }));
  const week = weekOf(kickoffAt);
  const same = gws.find((g) => g.week === week) ?? gws.find((g) => g.id !== currentId && g.weeks.includes(week));
  if (same) return same.status === 'UPCOMING' || !currentId || same.id === currentId ? same.id : currentId;
  const later = gws.find((g) => g.week > week);
  if (later) return later.status === 'UPCOMING' ? later.id : currentId ?? later.id;
  const number = (gws.at(-1)?.number ?? 0) + 1;
  const gw = await prisma.gameweek.create({ data: { seasonId, number, name: `Gameweek ${number}`, deadlineAt: new Date(kickoffAt.getTime() - DEADLINE_BEFORE_MIN * MIN), status: 'UPCOMING' } });
  console.log(`results-import: ${gw.name} added`);
  return gw.id;
}

async function refreshDeadlines(seasonId: string) {
  for (const g of await prisma.gameweek.findMany({ where: { seasonId, status: 'UPCOMING' }, include: { fixtures: { select: { kickoffAt: true } } } })) {
    if (!g.fixtures.length) continue;
    const deadline = Math.min(...g.fixtures.map((f) => f.kickoffAt.getTime())) - DEADLINE_BEFORE_MIN * MIN;
    if (g.deadlineAt.getTime() !== deadline) await prisma.gameweek.update({ where: { id: g.id }, data: { deadlineAt: new Date(deadline) } });
  }
}

/** Published from a match sheet, but the run was cut off before the points and suspensions were done. */
async function finishInterrupted(seasonId: string) {
  const published = await prisma.fixture.findMany({
    where: { seasonId, status: 'PUBLISHED', kickoffAt: { gte: STATS_AS_OF }, events: { some: { clientEventId: { startsWith: 'upl-official-' } } } },
    select: { id: true },
  });
  const done = new Set((await prisma.auditLog.findMany({ where: { action: 'discipline.apply', entityId: { in: published.map((f) => f.id) } }, select: { entityId: true } })).map((a) => a.entityId));
  for (const f of published) {
    if (done.has(f.id)) continue;
    await recomputeFixture(f.id);
    await applyDiscipline(f.id, null);
    console.log(`results-import: finished points and suspensions of an interrupted match (${f.id})`);
  }
}

// ---------- match sheets ----------

interface SheetEvent {
  code: string;
  minute: number;
  side: Side | null;
  playerId: string | null;
  secondaryPlayerId: string | null;
}

/** Saves one sheet as line-ups and verified events. Returns whether it had everything. */
async function loadSheet(f: FixtureRow, m: OfficialMatch, sheet: Sheet, io: { json: (p: string) => Promise<unknown>; read: (u: string) => Promise<string>; sourceId: string | null }) {
  const recorder = await prisma.user.findFirst({ where: { role: { in: ['SUPER_ADMIN', 'COMPETITION_ADMIN', 'MATCH_SUPERVISOR'] } }, orderBy: { createdAt: 'asc' } });
  if (!recorder) throw new Error('no admin account to record the events under');
  const gaps: string[] = [];
  const everyone = [...sheet.sides.HOME, ...sheet.sides.AWAY];
  const site = new Map<number, { name: string; slug: string }>();
  for (let i = 0; i < everyone.length; i += 100) {
    const ids = everyone.slice(i, i + 100).map((p) => p.id);
    const rows = (await io.json(`players?include=${ids.join(',')}&per_page=100&_fields=id,slug,title`)) as { id: number; slug: string; title: { rendered: string } }[];
    for (const r of rows) site.set(r.id, { name: htmlToText(r.title.rendered), slug: r.slug });
  }
  const players = await matchPlayers(f, sheet, site, io.sourceId, gaps);
  const nameOf = (id: number) => site.get(id)?.name ?? `player ${id}`;

  const evs: SheetEvent[] = [];
  const score = { HOME: 0, AWAY: 0 };
  const afterBreak = { HOME: 0, AWAY: 0 };
  let timeline: ReturnType<typeof timelineRows> | null = null;
  for (const side of ['HOME', 'AWAY'] as const) {
    const other = side === 'HOME' ? 'AWAY' : 'HOME';
    const club = side === 'HOME' ? m.home : m.away;
    const list = sheet.sides[side];
    const starters = list.filter((p) => p.starter).length;
    if (starters !== 11) gaps.push(`${club}: ${starters} starters listed`);

    const assists = list.flatMap((p) => p.assists.map((minute) => ({ p, minute, used: false })));
    for (const p of list) {
      const id = players.get(p.id) ?? null;
      /** An event whose minute the site leaves out goes at full time and is reported. */
      const at = (minute: number | null, what: string) => {
        if (minute === null) gaps.push(`minute of ${nameOf(p.id)}'s ${what}`);
        return minute ?? 90;
      };
      const add = (code: string, minute: number, secondary: string | null = null) => evs.push({ code, minute, side, playerId: id, secondaryPlayerId: secondary });
      for (const g of p.goals) {
        const minute = at(g, 'goal');
        const a = g === null ? undefined : assists.find((x) => !x.used && x.minute === g && x.p.id !== p.id);
        if (a) a.used = true;
        add('GOAL', minute, a ? players.get(a.p.id) ?? null : null);
        score[side]++;
        if (minute > 45) afterBreak[side]++;
      }
      for (const g of p.ownGoals) {
        const minute = at(g, 'own goal');
        add('OWN_GOAL', minute);
        score[other]++;
        if (minute > 45) afterBreak[other]++;
      }
      for (const c of p.yellows) add('YELLOW_CARD', at(c, 'yellow card'));
      for (const c of p.reds) add('RED_CARD', at(c, 'red card'));
      if (p.cameOnFor !== null) {
        timeline ??= timelineRows(await io.read(m.link));
        const minute = subMinute(timeline, nameOf(p.id), nameOf(p.cameOnFor));
        const off = players.get(p.cameOnFor);
        if (minute === null || !off || !id) gaps.push(`when ${nameOf(p.id)} replaced ${nameOf(p.cameOnFor)}`);
        else evs.push({ code: 'SUBSTITUTION', minute, side, playerId: off, secondaryPlayerId: id });
      }
    }
    for (const a of assists) if (!a.used) gaps.push(`which goal ${nameOf(a.p.id)} assisted`);
  }

  // Goals in the final score that nobody is credited with: kept, without a scorer, so the score is right.
  for (const [i, side] of (['HOME', 'AWAY'] as const).entries()) {
    const missing = m.score![i] - score[side];
    if (missing < 0) throw new Error(`the sheet has ${score[side]} goals for ${side === 'HOME' ? m.home : m.away} but the score says ${m.score![i]}`);
    if (!missing) continue;
    gaps.push(`scorer of ${missing} ${side === 'HOME' ? m.home : m.away} goal${missing > 1 ? 's' : ''}`);
    let firstHalf = sheet.half ? Math.max(0, sheet.half[i] - (score[side] - afterBreak[side])) : 0;
    for (let n = 0; n < missing; n++) evs.push({ code: 'GOAL', minute: firstHalf-- > 0 ? 45 : 90, side, playerId: null, secondaryPlayerId: null });
  }

  const whistle = (code: string, minute: number): SheetEvent => ({ code, minute, side: null, playerId: null, secondaryPlayerId: null });
  const ordered = [
    whistle('MATCH_START', 0),
    ...evs.filter((e) => e.minute <= 45).sort((a, b) => a.minute - b.minute),
    whistle('HALF_TIME', 45),
    whistle('SECOND_HALF_START', 45),
    ...evs.filter((e) => e.minute > 45).sort((a, b) => a.minute - b.minute),
    whistle('FULL_TIME', 90),
  ];
  const squad = (['HOME', 'AWAY'] as const).flatMap((side) =>
    sheet.sides[side].flatMap((p) => {
      const playerId = players.get(p.id);
      return playerId ? [{ fixtureId: f.id, playerId, side, isStarter: p.starter, shirtNumber: p.shirt }] : [];
    }),
  );
  const positions = new Map((await prisma.player.findMany({ where: { id: { in: squad.map((s) => s.playerId) } }, select: { id: true, position: true } })).map((p) => [p.id, p.position]));

  const complete = !gaps.length;
  const t0 = m.kickoffAt.getTime();
  const done = new Date(t0 + 110 * MIN);
  await prisma.$transaction(
    async (tx) => {
      // The match may have been picked up in Data Ops since the run began.
      const fresh = await tx.fixture.findUniqueOrThrow({ where: { id: f.id }, include: withWork });
      if (!['PUBLISHED', 'COMPLETED'].includes(fresh.status) || fresh.events.some((e) => e.origin !== 'IMPORTED' || e.version > 1)) throw new Error('it is being worked on in Data Ops');
      await tx.matchEvent.deleteMany({ where: { fixtureId: f.id } });
      await tx.matchSquadEntry.deleteMany({ where: { fixtureId: f.id } });
      await tx.matchSquadEntry.createMany({ data: squad.map((s) => ({ ...s, position: positions.get(s.playerId)! })), skipDuplicates: true });
      for (const [i, e] of ordered.entries()) {
        const at = new Date(t0 + (e.minute + (e.minute > 45 || e.code === 'SECOND_HALF_START' ? 15 : 0)) * MIN);
        await tx.matchEvent.create({
          data: {
            ...e, fixtureId: f.id, sequence: i + 1, status: 'VERIFIED', origin: 'IMPORTED', sourceId: io.sourceId, recordedById: recorder.id, clientEventId: `upl-official-${f.id}-${i}`, clientRecordedAt: at, verifiedAt: new Date(),
            verifications: { create: { decision: 'AUTO', note: 'Official match sheet' } },
          },
        });
      }
      await tx.fixture.update({
        where: { id: f.id },
        data: {
          status: 'COMPLETED', publishedAt: null, startedAt: m.kickoffAt, finishedAt: done, completedAt: done,
          notes: `Loaded from the official match sheet (${m.link}).${complete ? '' : ` Still to add: ${gaps.join('; ')}.`}`,
        },
      });
    },
    { timeout: 60_000 },
  );
  await recomputeFixture(f.id);
  if (complete) {
    // Published last: until then a restart leaves it COMPLETED, and the next run loads it again.
    await prisma.fixture.update({ where: { id: f.id }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
    await applyDiscipline(f.id, null);
  }
  console.log(`results-import: ${m.home} ${m.score!.join('-')} ${m.away}: ${squad.length} players, ${evs.length} events${complete ? ', published' : `, missing: ${gaps.join('; ')}`}`);
  return complete;
}

/**
 * Site player id -> our player id: by his page on the site, then by name in the club, then by shirt
 * number if part of the name agrees. Anyone else is a new player and is added. Where the site gives no
 * position he goes in as a midfielder, like the sheet-only players in players.csv, until an admin
 * corrects it in Data Ops > Players.
 */
async function matchPlayers(f: Fixture, sheet: Sheet, site: Map<number, { name: string; slug: string }>, sourceId: string | null, gaps: string[]) {
  const out = new Map<number, string>();
  const used = new Set<string>();
  const slugOf = (p: Player) => /\/player\/([^/]+)/.exec((p.seasonStats as { url?: string | null } | null)?.url ?? '')?.[1];
  const all = await prisma.player.findMany({ where: { origin: { not: 'SAMPLE' } } });
  const words = (s: string) => plain(s).split(' ').filter(Boolean);
  const full = (p: Player) => `${p.firstName} ${p.lastName}`;
  for (const side of ['HOME', 'AWAY'] as const) {
    const clubId = side === 'HOME' ? f.homeClubId : f.awayClubId;
    const club = all.filter((p) => p.clubId === clubId);
    for (const s of sheet.sides[side]) {
      const who = site.get(s.id);
      const free = (p: Player) => !used.has(p.id);
      const key = who && words(who.name).sort().join(' ');
      let p =
        who &&
        (all.find((x) => free(x) && slugOf(x) === who.slug) ??
          club.find((x) => free(x) && words(full(x)).sort().join(' ') === key) ??
          (s.shirt === null ? undefined : club.find((x) => free(x) && x.shirtNumber === s.shirt && words(full(x)).some((w) => w.length > 2 && words(who.name).includes(w)))));
      if (!p && who) {
        const position = s.position ?? 'MID';
        const [firstName, ...rest] = who.name.split(' ');
        const [lo, hi] = PRICE_RANGE[position];
        p = await prisma.player.create({
          data: { firstName: rest.length ? firstName : '', lastName: rest.join(' ') || firstName, clubId, position, shirtNumber: s.shirt, price: Math.round((lo + (hi - lo) * 0.25) / 5) * 5, origin: 'IMPORTED', sourceId },
        });
        console.log(`results-import: new player ${who.name} (${s.position ?? 'no position on the site, added as MID'})`);
      }
      if (!p) {
        // An unused substitute we do not know makes no difference to the match.
        const involved = s.starter || s.cameOnFor !== null || [s.goals, s.assists, s.ownGoals, s.yellows, s.reds].some((x) => x.length);
        if (involved) gaps.push(`${who?.name ?? `player ${s.id}`} is not in our player list`);
        continue;
      }
      used.add(p.id);
      out.set(s.id, p.id);
    }
  }
  return out;
}
