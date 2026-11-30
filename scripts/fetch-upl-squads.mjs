#!/usr/bin/env node
/**
 * One-off helper: builds data/upl-2026-27/players.csv from the public 2026/2027 Players pages
 * of the official UPL website, for testing in a non-commercial school project.
 *
 *   node scripts/fetch-upl-squads.mjs          read the list, then each player's page (about 10 minutes)
 *   node scripts/fetch-upl-squads.mjs --list   read only the list (names, positions, stats, no clubs)
 *
 * It is NOT part of the app and never runs on its own. It reads one page every 1.5 seconds,
 * remembers pages it already read (data/upl-2026-27/.cache), and can be stopped and re-run.
 * Check the CSV it writes, then run: pnpm db:import-upl
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'data/upl-2026-27');
const cacheDir = join(dataDir, '.cache');
const LIST_URL = 'https://upl.co.ug/list/2026-2027-players/';
const DELAY_MS = 1500;
const listOnly = process.argv.includes('--list');

mkdirSync(cacheDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const decode = (s) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();

async function get(url) {
  const file = join(cacheDir, url.replace(/[^a-z0-9]+/gi, '_').slice(-120) + '.html');
  if (existsSync(file)) return readFileSync(file, 'utf8');
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'UPL Fantasy school project (one-off squad import)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      writeFileSync(file, html);
      await sleep(DELAY_MS);
      return html;
    } catch (e) {
      console.log(`  ${url} failed (${e.message}), try ${attempt} of 3`);
      await sleep(DELAY_MS * attempt * 2);
    }
  }
  return null;
}

const POSITIONS = { goalkeeper: 'GK', defender: 'DEF', midfielder: 'MID', forward: 'FWD' };
const clubs = readFileSync(join(dataDir, 'clubs.csv'), 'utf8')
  .split(/\r?\n/)
  .slice(1)
  .map((l) => l.split(',')[1])
  .filter(Boolean);
const clubFor = (team) => clubs.find((c) => c.toLowerCase() === team.toLowerCase()) ?? null;

// 1. The list: one table per position. Each row = player link + stat cells.
console.log(`Reading ${LIST_URL}`);
const list = await get(LIST_URL);
if (!list) {
  console.error('Could not read the players list. Check your internet connection and try again.');
  process.exit(1);
}
const players = new Map();
// Split the page at each position caption so every row knows its position.
const parts = list.split(/(>\s*(?:Goalkeeper|Defender|Midfielder|Forward)s?\s*<)/i);
let position = null;
for (const part of parts) {
  const cap = /^>\s*(Goalkeeper|Defender|Midfielder|Forward)/i.exec(part);
  if (cap) {
    position = POSITIONS[cap[1].toLowerCase()];
    continue;
  }
  if (!position) continue;
  for (const row of part.match(/<tr[\s\S]*?<\/tr>/gi) ?? []) {
    const link = /href="(https?:\/\/upl\.co\.ug\/player\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(row);
    if (!link) continue;
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => decode(m[1]));
    const nums = cells.slice(cells.findIndex((c) => c === decode(link[2])) + 1).map(Number);
    const [goals, assists, yellow, red, apps, , , , own] = nums;
    if (!players.has(link[1])) players.set(link[1], { url: link[1], name: decode(link[2]), position, goals, assists, yellow, red, apps, own });
  }
}
console.log(`Found ${players.size} players`);
if (!players.size) {
  console.error('No players found: the website layout may have changed. Nothing was written.');
  process.exit(1);
}

// 2. Each player's page has "Current Team" and usually the shirt number.
let done = 0;
if (!listOnly) {
  for (const p of players.values()) {
    done++;
    const html = await get(p.url);
    if (!html) continue;
    const team = /Current Team\s*<\/(?:dt|th|strong|span)>\s*<(?:dd|td|span)[^>]*>([\s\S]*?)<\/(?:dd|td|span)>/i.exec(html);
    p.team = team ? decode(team[1]) : '';
    const num = /sp-player-number[^>]*>\s*(\d{1,2})\s*</i.exec(html) ?? /<strong>\s*(\d{1,2})\s*<\/strong>/i.exec(html);
    p.number = num ? num[1] : '';
    if (done % 25 === 0) console.log(`  ${done} of ${players.size} player pages read`);
  }
}

// 3. Write players.csv (only players at one of the 18 clubs) and a list of the rest.
const q = (s) => (/[",]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s ?? ''));
const header = 'club,first_name,last_name,position,shirt_number,nationality,price,source,goals,assists,yellow_cards,red_cards,appearances,own_goals';
const rows = [];
const unmatched = [];
for (const p of players.values()) {
  const club = p.team ? clubFor(p.team) : null;
  if (!club) {
    unmatched.push(`${p.name} (${p.team || 'no club found'}) ${p.url}`);
    continue;
  }
  const words = p.name.split(' ');
  const last = words.pop();
  rows.push([club, words.join(' '), last, p.position, p.number, '', '', 'upl.co.ug', p.goals ?? '', p.assists ?? '', p.yellow ?? '', p.red ?? '', p.apps ?? '', p.own ?? ''].map(q).join(','));
}
rows.sort();
if (rows.length) {
  writeFileSync(join(dataDir, 'players.csv'), [header, ...rows].join('\n') + '\n');
  console.log(`\nWrote ${rows.length} players to data/upl-2026-27/players.csv`);
} else console.log('\nNo player could be matched to a club, so players.csv was left as it was.');
if (unmatched.length) {
  writeFileSync(join(dataDir, 'players-unmatched.txt'), unmatched.join('\n') + '\n');
  console.log(`${unmatched.length} players had no club from the 18 (listed in data/upl-2026-27/players-unmatched.txt)`);
}
console.log('Check the file, then run: pnpm db:import-upl');
