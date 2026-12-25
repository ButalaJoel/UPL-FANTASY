/**
 * Logic behind the News tab, shared by web and mobile: statuses, links inside articles,
 * the "How to play" rules, the quick quiz, the hall of fame and video links.
 */
import { DEFAULT_SCORING_RULES, formatPrice, STATUS_BACKGROUNDS, type GameRules, type StatusInput } from '@kiwanja/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type { Club, ClubRef, SeasonStatsRow, TableRow } from './types';

// ---------- Statuses ----------

export interface StatusItem {
  id: string;
  kind: 'PHOTO' | 'VIDEO' | 'TEXT';
  text: string | null;
  mediaUrl: string | null;
  background: string | null;
  linkUrl: string | null;
  createdAt: string;
  expiresAt: string;
}
export interface StatusGroup {
  /** "league" or a club id. */
  id: string;
  name: string;
  club: (ClubRef & { id: string; name: string }) | null;
  latestAt: string;
  items: StatusItem[];
}
export const useStatuses = () => useQuery({ queryKey: ['statuses'], queryFn: () => api<{ groups: StatusGroup[] }>('/statuses'), staleTime: 60_000, refetchInterval: 120_000 });

export type OpsStatus = StatusItem & { club: (ClubRef & { id: string; name: string }) | null; author: string | null; live: boolean };
export const useOpsStatuses = () => useQuery({ queryKey: ['ops', 'statuses'], queryFn: () => api<OpsStatus[]>('/ops/statuses') });
export function useStatusAdmin() {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['ops', 'statuses'] });
    qc.invalidateQueries({ queryKey: ['statuses'] });
  };
  return {
    create: useMutation({ mutationFn: (b: Partial<StatusInput> & Pick<StatusInput, 'kind'>) => api<StatusItem>('/ops/statuses', { body: b }), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: string) => api(`/ops/statuses/${id}`, { method: 'DELETE' }), onSuccess: refresh }),
  };
}
export { STATUS_BACKGROUNDS };

/** Seen statuses are remembered per device so circles can show a grey ring once watched. */
export const statusSeenKey = 'upl.statuses.seen.v1';
export const groupSeen = (g: StatusGroup, seen: Set<string>) => g.items.every((i) => seen.has(i.id));

// ---------- Video links ----------

export type VideoLink = { type: 'youtube'; id: string; embedUrl: string; thumbUrl: string; url: string } | { type: 'file'; url: string };
/** Understands YouTube links (watch, youtu.be, shorts, embed) and direct video files. */
export function parseVideoUrl(url: string | null | undefined): VideoLink | null {
  if (!url) return null;
  const yt = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/.exec(url);
  if (yt) return { type: 'youtube', id: yt[1], embedUrl: `https://www.youtube.com/embed/${yt[1]}?rel=0`, thumbUrl: `https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg`, url };
  return { type: 'file', url };
}

// ---------- Links inside articles ----------

export type LinkTarget = { kind: 'club'; id: string } | { kind: 'player'; id: string } | { kind: 'rule'; id: RuleSectionId };
export type TextSegment = { text: string; link?: LinkTarget };
export interface EntityIndex {
  pattern: RegExp | null;
  byName: Map<string, LinkTarget>;
}

/** Fantasy words that link to the matching part of "How to play". */
const RULE_TERMS: [string, RuleSectionId][] = [
  ['vice-captain', 'captain'],
  ['captaincy', 'captain'],
  ['captain', 'captain'],
  ['wildcard', 'transfers'],
  ['free hit', 'transfers'],
  ['triple captain', 'captain'],
  ['bench boost', 'captain'],
  ['free transfer', 'transfers'],
  ['points hit', 'transfers'],
  ['transfer deadline', 'deadlines'],
  ['deadline', 'deadlines'],
  ['auto-sub', 'captain'],
  ['clean sheet', 'scoring'],
  ['bonus points', 'scoring'],
  ['fantasy points', 'scoring'],
  ['price rise', 'prices'],
  ['price drop', 'prices'],
  ['budget', 'squad'],
];
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Builds the list of names to link: every club (with and without "FC"), every player by full name,
 * and fantasy rule words. Placeholder players (e.g. "NEC Keeper 1") are skipped.
 */
export function buildEntityIndex(clubs: Pick<Club, 'id' | 'name' | 'shortName'>[], players: { id: string; firstName: string; lastName: string }[]): EntityIndex {
  const byName = new Map<string, LinkTarget>();
  for (const c of clubs) {
    byName.set(c.name.toLowerCase(), { kind: 'club', id: c.id });
    const bare = c.name.replace(/\s+(FC|F\.C\.)$/i, '').trim();
    if (bare.length > 3) byName.set(bare.toLowerCase(), { kind: 'club', id: c.id });
  }
  for (const p of players) {
    const full = `${p.firstName} ${p.lastName}`.trim();
    if (full.split(' ').length < 2 || /\d/.test(full)) continue;
    if (!byName.has(full.toLowerCase())) byName.set(full.toLowerCase(), { kind: 'player', id: p.id });
  }
  for (const [term, id] of RULE_TERMS) if (!byName.has(term)) byName.set(term, { kind: 'rule', id });
  const names = [...byName.keys()].sort((a, b) => b.length - a.length).map(escape);
  return { byName, pattern: names.length ? new RegExp(`(?<![\\w-])(${names.join('|')})(?![\\w-])`, 'gi') : null };
}

/**
 * Splits text into plain and linked pieces. Each club, player or rule is linked once per article
 * (pass the same `used` set for every paragraph), like the big league sites do.
 */
export function linkText(text: string, index: EntityIndex, used: Set<string> = new Set()): TextSegment[] {
  if (!index.pattern) return [{ text }];
  const out: TextSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(index.pattern)) {
    const target = index.byName.get(m[0].toLowerCase());
    if (!target) continue;
    const key = `${target.kind}:${target.id}`;
    if (used.has(key)) continue;
    used.add(key);
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], link: target });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

// ---------- How to play ----------

export type RuleSectionId = 'squad' | 'captain' | 'transfers' | 'deadlines' | 'scoring' | 'prices';
export interface RuleSection {
  id: RuleSectionId;
  title: string;
  lines: string[];
}
/** The game rules in plain words, built from the live settings so they never go out of date. */
export function buildRuleSections(rules: GameRules): RuleSection[] {
  const c = rules.squad.composition;
  const t = rules.transfers;
  const scoring = DEFAULT_SCORING_RULES.filter((r) => r.enabled && !r.experimental).map((r) => {
    const p = r.points;
    const same = p.GK === p.DEF && p.DEF === p.MID && p.MID === p.FWD;
    const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
    return `${r.label}: ${same ? sign(p.GK) : `GK ${sign(p.GK)}, DEF ${sign(p.DEF)}, MID ${sign(p.MID)}, FWD ${sign(p.FWD)}`}`;
  });
  return [
    {
      id: 'squad',
      title: 'Your squad',
      lines: [
        `Pick ${rules.squad.size} players: ${c.GK} goalkeepers, ${c.DEF} defenders, ${c.MID} midfielders and ${c.FWD} forwards.`,
        `Your budget is ${formatPrice(rules.squad.budget, rules)}.`,
        `You can pick at most ${rules.squad.maxPerClub} players from one club.`,
        `${rules.squad.startersCount} players start each gameweek. Allowed formations: ${rules.formations.join(', ')}.`,
      ],
    },
    {
      id: 'captain',
      title: 'Captain and substitutes',
      lines: [
        `Your captain scores ${rules.captain.multiplier} times his points.`,
        rules.captain.viceTakesOver ? 'If your captain does not play, your vice-captain takes over.' : 'Pick your captain carefully: there is no vice-captain cover.',
        ...(rules.chips.tripleCaptain ? ['Triple Captain: once a season, your captain scores three times his points.'] : []),
        ...(rules.chips.benchBoost ? ['Bench Boost: once a season, your substitutes score too.'] : []),
        rules.autoSubs ? 'If a starter does not play, a bench player comes on automatically, in bench order, as long as the formation stays valid.' : 'Bench players do not come on automatically.',
      ],
    },
    {
      id: 'transfers',
      title: 'Transfers',
      lines: [
        `You get ${t.freePerGameweek} free transfer${t.freePerGameweek === 1 ? '' : 's'} each gameweek, and can bank up to ${t.maxBanked}.`,
        `Each extra transfer costs ${t.hitCost} points (a points hit).`,
        `You have ${t.wildcardsPerSeason} wildcard${t.wildcardsPerSeason === 1 ? '' : 's'} a season: a gameweek of free transfers.`,
        ...(rules.chips.freeHit ? ['Free Hit: unlimited free transfers for one gameweek, then your old squad comes back.'] : []),
        ...(t.unlimitedBeforeFirstDeadline ? ['Transfers are unlimited until your first deadline.'] : []),
      ],
    },
    { id: 'deadlines', title: 'Deadlines', lines: ['Every gameweek has a deadline before the first match kicks off. Your team, captain and transfers lock at the deadline.'] },
    { id: 'scoring', title: 'How players score', lines: scoring },
    {
      id: 'prices',
      title: 'Player prices',
      lines: rules.pricing.enabled
        ? [`Prices move with demand: when enough managers buy or sell a player (${rules.pricing.thresholdPct}% of teams), his price goes up or down, at most ${rules.pricing.maxChangePerGameweek} times a gameweek.`]
        : ['Player prices are fixed for the season.'],
    },
  ];
}

// ---------- Quiz ----------

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
}
/** A quick quiz built from this season's real table and stats, so it changes every week. */
export function buildQuiz(table: TableRow[] | undefined, stats: SeasonStatsRow[] | undefined): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  const pick = <T,>(list: T[], right: T, n = 3) => {
    const wrong = list.filter((x) => x !== right).slice(0, n);
    const all = [right, ...wrong];
    // Stable shuffle: the right answer moves position with the list length.
    const shift = (list.length + all.length) % all.length;
    return { options: [...all.slice(shift), ...all.slice(0, shift)], answer: (all.length - shift) % all.length };
  };
  if (table?.length) {
    const leader = table[0];
    const p = pick(table.slice(1, 6).map((r) => r.club.name).concat(), leader.club.name);
    out.push({ q: 'Who is top of the UPL table right now?', options: p.options, answer: p.answer });
    const attack = [...table].sort((a, b) => b.goalsFor - a.goalsFor);
    const p2 = pick(attack.slice(1, 5).map((r) => r.club.name), attack[0].club.name);
    out.push({ q: 'Which club has scored the most league goals?', options: p2.options, answer: p2.answer });
  }
  if (stats?.length) {
    const scorers = [...stats].sort((a, b) => b.seasonStats.goals - a.seasonStats.goals);
    const top = scorers[0];
    if (top && top.seasonStats.goals > 0) {
      const name = (r: SeasonStatsRow) => `${r.firstName} ${r.lastName}`;
      const p = pick(scorers.slice(1, 5).map(name), name(top));
      out.push({ q: `Who is the UPL's top scorer this season (${top.seasonStats.goals} goals)?`, options: p.options, answer: p.answer });
    }
  }
  return out;
}

// ---------- Hall of fame ----------

export interface FameEntry {
  title: string;
  name: string;
  detail: string;
  link: LinkTarget | null;
  club?: ClubRef | null;
}
/** This season's record holders so far, from the official stats and the table. */
export function buildHallOfFame(table: TableRow[] | undefined, stats: SeasonStatsRow[] | undefined): FameEntry[] {
  const out: FameEntry[] = [];
  const best = (key: 'goals' | 'assists' | 'appearances') => [...(stats ?? [])].sort((a, b) => (b.seasonStats[key] ?? 0) - (a.seasonStats[key] ?? 0))[0];
  const g = best('goals');
  if (g?.seasonStats.goals) out.push({ title: 'Golden Boot race', name: `${g.firstName} ${g.lastName}`, detail: `${g.seasonStats.goals} goals`, link: { kind: 'player', id: g.id }, club: g.club });
  const a = best('assists');
  if (a?.seasonStats.assists) out.push({ title: 'Playmaker', name: `${a.firstName} ${a.lastName}`, detail: `${a.seasonStats.assists} assists`, link: { kind: 'player', id: a.id }, club: a.club });
  if (table?.length) {
    const t = table[0];
    out.push({ title: 'League leaders', name: t.club.name, detail: `${t.points} pts from ${t.played} games`, link: { kind: 'club', id: t.clubId }, club: t.club });
    const def = [...table].sort((x, y) => x.goalsAgainst - y.goalsAgainst)[0];
    out.push({ title: 'Best defence', name: def.club.name, detail: `${def.goalsAgainst} conceded`, link: { kind: 'club', id: def.clubId }, club: def.club });
  }
  return out;
}

/** Partners shown at the bottom of the News tab. */
export const PARTNERS = [
  { id: 'startimes', name: 'StarTimes', role: 'Title sponsor', url: 'https://www.startimestv.com' },
  { id: 'fufa', name: 'FUFA', role: 'Organiser', url: 'https://fufa.co.ug' },
  { id: 'upl', name: 'Uganda Premier League', role: 'League', url: 'https://upl.co.ug' },
] as const;

/** The stats partner credited at the top right of the News tab. */
export const STATS_PROVIDER = { name: 'NOVA STATS', label: 'Stats by' } as const;
