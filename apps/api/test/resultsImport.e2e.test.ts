/** Fixtures, results and match sheets from upl.co.ug (the website is faked here). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/db.js';
import type { Fetcher } from '../src/services/newsImport.js';
import { RESULTS_SETTINGS_KEY, parseMatches, parseTimes, runResultsImport, subMinute, timelineRows } from '../src/services/resultsImport.js';
import { recomputeFixture } from '../src/services/scoringPipeline.js';

const NOW = new Date('2026-12-25T09:00:00Z');
const ev = (id: number, title: string, date_gmt: string, main_results: string[] = [], extra = {}) => ({
  id, title: { rendered: title }, date_gmt, modified_gmt: '2026-12-24T10:00:00', link: `https://upl.co.ug/event/${id}/`, leagues: [6], seasons: [415], venues: [9], main_results, ...extra,
});
const row = (number: string, status: 'lineup' | 'sub', extra = {}) => ({ number, status, position: ['4'], goals: '', assists: '', yellowcards: '', redcards: '', owngoals: '', sub: '0', ...extra });

/** Eleven starters and one substitute per side: ids 100.. (home) and 200.. (away). */
const eleven = (base: number, edit: Record<number, object> = {}) =>
  Object.fromEntries([['0', { goals: 'Goals' }], ...Array.from({ length: 12 }, (_, i) => [String(base + i), row(String(i + 1), i < 11 ? 'lineup' : 'sub', edit[i])])]);

let events: ReturnType<typeof ev>[] = [];
let sheets: Record<number, object> = {};
const asked: string[] = [];
const site: Fetcher = async (url) => {
  asked.push(url);
  const reply = (v: unknown) => ({ ok: true, status: 200, text: async () => (typeof v === 'string' ? v : JSON.stringify(v)) });
  const one = /\/events\/(\d+)\?/.exec(url);
  if (one) return reply(sheets[Number(one[1])] ?? { teams: [1, 2], performance: [], results: [] });
  if (url.includes('/events?')) return reply(events);
  if (url.includes('/venues?')) return reply([{ id: 9, name: 'Hoima City Stadium &#8211; Hoima' }]);
  const inc = /players\?include=([\d,]+)/.exec(url);
  if (inc) return reply(inc[1].split(',').map((id) => ({ id: Number(id), slug: `rp-${id}`, title: { rendered: `Rp Man${id}` } })));
  if (url.startsWith('https://upl.co.ug/event/')) return reply("<table><tr><td>Rp Man111 <br/> Rp Man110</td><td>70'</td><td></td></tr><tr><td></td><td>30'</td><td>9. Rp Man205</td></tr></table>");
  return { ok: false, status: 404, text: async () => '' };
};
const run = (now = NOW) => runResultsImport({ fetcher: site, now, pauseMs: 0 });

let seasonId = '';
let oldSeason = '';
const club: Record<string, string> = {};
const fx = (h: string, a: string) => prisma.fixture.findFirstOrThrow({ where: { seasonId, homeClubId: club[h], awayClubId: club[a] }, include: { events: true, squad: true, gameweek: true } });

beforeAll(async () => {
  const old = await prisma.season.findFirstOrThrow({ where: { isCurrent: true } });
  oldSeason = old.id;
  await prisma.season.update({ where: { id: old.id }, data: { isCurrent: false } });
  const comp = await prisma.competition.create({ data: { name: 'RI League', shortName: 'RI', origin: 'IMPORTED' } });
  const season = await prisma.season.create({ data: { competitionId: comp.id, name: 'RI 2026/27', startDate: new Date('2026-08-28'), endDate: new Date('2027-06-30'), isCurrent: true } });
  seasonId = season.id;
  for (const [i, name] of ['RI Alpha FC', 'RI Beta FC', 'RI Gamma FC', 'RI Delta FC'].entries()) club[name.split(' ')[1]] = (await prisma.club.create({ data: { name, shortName: `R${i}X`, primaryColor: '#111111', secondaryColor: '#ffffff', origin: 'IMPORTED' } })).id;
  for (const [c, base] of [['Alpha', 100], ['Beta', 200]] as const)
    for (let i = 0; i < 12; i++)
      await prisma.player.create({ data: { firstName: 'Rp', lastName: `Man${base + i}`, clubId: club[c], position: i ? 'MID' : 'GK', shirtNumber: i + 1, price: 50, origin: 'IMPORTED' } });
  const gw = (number: number, first: string) => prisma.gameweek.create({ data: { seasonId, number, name: `Gameweek ${number}`, deadlineAt: new Date(new Date(first).getTime() - 90 * 60_000), status: 'UPCOMING' } });
  const g1 = await gw(1, '2026-12-22T13:00:00Z');
  const g2 = await gw(2, '2026-12-28T17:00:00Z');
  const add = (h: string, a: string, at: string, gameweekId: string) =>
    prisma.fixture.create({ data: { seasonId, competitionId: comp.id, gameweekId, homeClubId: club[h], awayClubId: club[a], kickoffAt: new Date(at), origin: 'IMPORTED' } });
  await add('Alpha', 'Beta', '2026-12-22T13:00:00Z', g1.id);
  await add('Gamma', 'Delta', '2026-12-23T13:00:00Z', g1.id);
  await add('Beta', 'Gamma', '2026-12-28T17:00:00Z', g2.id);

  events = [
    ev(1, 'RI Alpha FC vs RI Beta FC', '2026-12-22T13:00:41', ['2', '1']),
    ev(2, 'RI Gamma FC vs RI Delta FC', '2026-12-23T13:00:02', ['3', '4']),
    ev(3, 'RI Beta FC vs RI Gamma FC', '2026-12-28T13:00:57'),
    ev(4, 'RI Alpha FC vs RI Delta FC', '2027-01-05T13:00:34'),
    ev(5, 'RI Old FC vs RI Season FC', '2025-01-05T13:00:34', ['1', '0'], { seasons: [404] }),
  ];
  sheets = {
    1: {
      id: 1, teams: [1, 2], results: { 1: { firsthalf: '1' }, 2: { firsthalf: '1' } },
      performance: {
        1: eleven(100, { 5: { goals: "2 (12', 60')" }, 6: { assists: "1 (60')" }, 11: { sub: '110' } }),
        2: eleven(200, { 4: { goals: "1 (30')", yellowcards: "1 (45+2')" } }),
      },
    },
  };
});

afterAll(async () => {
  await prisma.fixture.deleteMany({ where: { seasonId } });
  await prisma.gameweek.deleteMany({ where: { seasonId } });
  await prisma.player.deleteMany({ where: { clubId: { in: Object.values(club) } } });
  const s = await prisma.season.delete({ where: { id: seasonId } });
  await prisma.competition.delete({ where: { id: s.competitionId } });
  await prisma.club.deleteMany({ where: { id: { in: Object.values(club) } } });
  await prisma.season.update({ where: { id: oldSeason }, data: { isCurrent: true } });
  await prisma.appSetting.deleteMany({ where: { key: RESULTS_SETTINGS_KEY } });
  await prisma.$disconnect();
});

describe('results import', () => {
  it('reads the formats used on the site', () => {
    expect(parseTimes("2 (60', 72')")).toEqual([60, 72]);
    expect(parseTimes("1 (45+2')")).toEqual([45]);
    expect(parseTimes('2')).toEqual([null, null]);
    expect(parseTimes('')).toEqual([]);
    const rows = timelineRows("<tr><td>7. José Lule</td><td>90+2'</td></tr><tr><td>Ann Bee</td><td>Cee Dee</td><td>5'</td></tr>");
    expect(rows.map((r) => r.minute)).toEqual([90, 5]);
    expect(subMinute(rows, 'Cee Dee', 'Ann Bee')).toBe(5);
    expect(subMinute(rows, 'Jose Lule', 'Ann Bee')).toBeNull();
    expect(parseMatches([ev(9, 'A FC vs B FC', '2026-12-28T13:00:57')])[0]).toMatchObject({ home: 'A FC', away: 'B FC', score: null, kickoffAt: new Date('2026-12-28T13:00:00Z') });
  });

  it('stores results, publishes complete sheets, reschedules and adds matches', async () => {
    const r = await run();
    expect(r).toMatchObject({ ok: true, matches: 4, added: 1, moved: 1, results: 2, sheets: 1, incomplete: 0 });

    const ab = await fx('Alpha', 'Beta');
    expect(ab).toMatchObject({ status: 'PUBLISHED', homeScore: 2, awayScore: 1 });
    expect(ab.squad.filter((s) => s.isStarter)).toHaveLength(22);
    expect(ab.events.find((e) => e.code === 'SUBSTITUTION')!.minute).toBe(70);
    expect(ab.events.filter((e) => e.code === 'GOAL' && e.secondaryPlayerId)).toHaveLength(1);
    const scorer = await prisma.playerFixturePoints.findFirstOrThrow({ where: { fixtureId: ab.id, player: { lastName: 'Man105' } } });
    expect(scorer.confirmedPoints).toBe(scorer.provisionalPoints);
    expect(scorer.confirmedPoints).toBeGreaterThan(10);
    const off = await prisma.playerFixturePoints.findFirstOrThrow({ where: { fixtureId: ab.id, player: { lastName: 'Man110' } } });
    expect(off.minutes).toBe(70);

    // No sheet yet: the score is shown, and re-scoring never wipes it.
    const gd = await fx('Gamma', 'Delta');
    expect(gd).toMatchObject({ status: 'PUBLISHED', homeScore: 3, awayScore: 4 });
    await recomputeFixture(gd.id);
    expect(await fx('Gamma', 'Delta')).toMatchObject({ homeScore: 3, awayScore: 4 });

    const bg = await fx('Beta', 'Gamma');
    expect(bg).toMatchObject({ status: 'SCHEDULED', venue: 'Hoima City Stadium – Hoima' });
    expect(bg.kickoffAt).toEqual(new Date('2026-12-28T13:00:00Z'));
    expect(bg.gameweek).toMatchObject({ number: 2, status: 'UPCOMING', deadlineAt: new Date('2026-12-28T11:30:00Z') });
    expect((await fx('Alpha', 'Delta')).gameweek).toMatchObject({ number: 3, status: 'UPCOMING' });
    expect((await prisma.gameweek.findFirstOrThrow({ where: { seasonId, number: 1 } })).status).toBe('FINISHED');
  });

  it('changes nothing on a second run and does not read finished sheets again', async () => {
    asked.length = 0;
    expect(await run()).toMatchObject({ ok: true, added: 0, moved: 0, results: 0, sheets: 0 });
    expect(asked.some((u) => /\/events\/\d+/.test(u))).toBe(false);
  });

  it('tries again when the site drops a connection', async () => {
    let calls = 0;
    const flaky: Fetcher = async (url) => {
      if (++calls === 1) throw new Error('fetch failed');
      return site(url);
    };
    expect(await runResultsImport({ fetcher: flaky, now: NOW, pauseMs: 0 })).toMatchObject({ ok: true, matches: 4 });
  });

  it('finishes a match whose points were cut off by a restart', async () => {
    const ab = await fx('Alpha', 'Beta');
    await prisma.playerFixturePoints.deleteMany({ where: { fixtureId: ab.id } });
    await prisma.auditLog.deleteMany({ where: { action: 'discipline.apply', entityId: ab.id } });
    await run();
    expect(await prisma.playerFixturePoints.count({ where: { fixtureId: ab.id } })).toBe(24);
    expect(await prisma.auditLog.count({ where: { action: 'discipline.apply', entityId: ab.id } })).toBe(1);
  });

  it('keeps the official score when the sheet has gaps, and waits for an admin', async () => {
    sheets[2] = { id: 2, teams: [1, 2], results: { 1: { firsthalf: '0' }, 2: { firsthalf: '2' } }, performance: { 1: eleven(300, { 3: { goals: "2 (50', 70')" } }), 2: eleven(400, { 3: { goals: "4 (5', 6', 55', 90')" } }) } };
    events[1] = { ...events[1], modified_gmt: '2026-12-25T08:00:00' };
    expect(await run()).toMatchObject({ sheets: 1, incomplete: 1 });
    const gd = await fx('Gamma', 'Delta');
    expect(gd).toMatchObject({ status: 'COMPLETED', homeScore: 3, awayScore: 4 });
    expect(gd.notes).toContain('scorer of 1 RI Gamma FC goal');
    expect(gd.squad).toHaveLength(24); // players new to us were added
  });

  it('leaves a match alone once somebody has worked on it', async () => {
    const gd = await fx('Gamma', 'Delta');
    await prisma.matchEvent.update({ where: { id: gd.events[0].id }, data: { version: 2 } });
    events[1] = { ...events[1], modified_gmt: '2026-12-25T08:30:00', main_results: ['9', '9'] };
    expect(await run()).toMatchObject({ ok: true, results: 0, sheets: 0 });
    expect(await fx('Gamma', 'Delta')).toMatchObject({ homeScore: 3, awayScore: 4 });
  });

  it('moves a postponed match to a new week and waits for a score to be final', async () => {
    events[2] = { ...events[2], date_gmt: '2027-01-06T13:00:57' };
    expect(await run()).toMatchObject({ moved: 1 });
    expect((await fx('Beta', 'Gamma')).gameweek!.number).toBe(3);
    events[3] = { ...events[3], main_results: ['1', '0'] };
    expect(await run(new Date('2027-01-05T14:00:00Z'))).toMatchObject({ ok: true, results: 0 });
    expect((await fx('Alpha', 'Delta')).status).toBe('SCHEDULED');
    // Gameweek 2 lost its only match: it does not hold up gameweek 3.
    expect((await prisma.gameweek.findMany({ where: { seasonId }, orderBy: { number: 'asc' } })).map((g) => g.status)).toEqual(['FINISHED', 'FINISHED', 'LIVE']);
  });
});
