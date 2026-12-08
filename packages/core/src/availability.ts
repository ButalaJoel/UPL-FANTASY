/**
 * Player availability (FPL style) and the starting-price model.
 * Pure functions: shared by the API, the web app and the mobile app.
 */
import type { Position } from './football.js';

export const PLAYER_STATUSES = ['AVAILABLE', 'DOUBTFUL', 'INJURED', 'ILL', 'SUSPENDED', 'UNAVAILABLE'] as const;
export type PlayerStatus = (typeof PLAYER_STATUSES)[number];
export const PLAYER_STATUS_LABEL: Record<PlayerStatus, string> = {
  AVAILABLE: 'Available',
  DOUBTFUL: 'Doubtful',
  INJURED: 'Injured',
  ILL: 'Ill',
  SUSPENDED: 'Suspended',
  UNAVAILABLE: 'Unavailable',
};
/** The choices FPL uses for "chance of playing next round". */
export const CHANCE_OF_PLAYING = [0, 25, 50, 75, 100] as const;

/** Disciplinary rules: a red card bans for 1 match; every 3rd yellow card of the season bans for 1 match. */
export const DISCIPLINE = { redCardBan: 1, yellowCardLimit: 3, yellowCardBan: 1 };

export type Availability = { status: string; statusNote?: string | null; chanceOfPlaying?: number | null; expectedReturn?: string | Date | null; suspensionMatches?: number | null };

/** Chance of playing the next match, 0-100. */
export function chanceOf(p: Availability): number {
  if (p.chanceOfPlaying != null) return p.chanceOfPlaying;
  if (p.status === 'AVAILABLE') return 100;
  if (p.status === 'DOUBTFUL') return 50;
  return 0;
}

/** Traffic-light level, like the FPL flag: none (fit), amber (doubt), red (out). */
export function availabilityLevel(p: Availability): 'none' | 'amber' | 'red' {
  const c = chanceOf(p);
  if (p.status === 'AVAILABLE' && c >= 100) return 'none';
  return c >= 25 ? 'amber' : 'red';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** One line for a player list or profile, e.g. "Injured - hamstring. 25% chance of playing. Expected back 20 Dec". */
export function availabilityText(p: Availability): string | null {
  if (p.status === 'AVAILABLE' && (p.chanceOfPlaying == null || p.chanceOfPlaying >= 100)) return p.statusNote || null;
  const label = PLAYER_STATUS_LABEL[p.status as PlayerStatus] ?? p.status;
  const parts = [p.statusNote ? `${label}: ${p.statusNote}` : label];
  if (p.status === 'SUSPENDED' && p.suspensionMatches) parts.push(`Misses ${p.suspensionMatches} more match${p.suspensionMatches > 1 ? 'es' : ''}`);
  parts.push(`${chanceOf(p)}% chance of playing`);
  if (p.expectedReturn) {
    const d = new Date(p.expectedReturn);
    if (!Number.isNaN(d.getTime())) parts.push(`Expected back ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`);
  }
  return parts.join('. ');
}

// ---------------------------------------------------------------------------------------------
// Starting prices
// ---------------------------------------------------------------------------------------------

export type SeasonStats = { goals: number; assists: number; yellowCards: number; redCards: number; appearances: number; winPct?: number; ownGoals?: number };

/** Price range per position, in tenths (40 = 4.0m), like FPL's cheapest and dearest players. */
export const PRICE_RANGE: Record<Position, [number, number]> = { GK: [40, 60], DEF: [40, 65], MID: [45, 100], FWD: [45, 110] };

/**
 * Expected fantasy points per match from last results, using this game's scoring:
 * 2 for playing, goals (GK/DEF 6, MID 5, FWD 4), 3 per assist, clean sheets (GK/DEF 4, MID 1)
 * estimated from the club's clean-sheet rate, minus cards.
 */
export function pointsPerMatch(position: Position, s: SeasonStats, clubCleanSheetRate: number): number {
  if (!s.appearances) return 0;
  const goalPts = { GK: 6, DEF: 6, MID: 5, FWD: 4 }[position];
  const csPts = { GK: 4, DEF: 4, MID: 1, FWD: 0 }[position];
  const total = 2 * s.appearances + goalPts * s.goals + 3 * s.assists + csPts * clubCleanSheetRate * s.appearances - s.yellowCards - 3 * s.redCards - 2 * (s.ownGoals ?? 0);
  return total / s.appearances;
}

/**
 * FPL-style starting price. FPL prices each player on how many points they are expected to score:
 * last season's points, minutes and the strength of their team, within a range for each position.
 * Here: points per match (above), weighted by how regularly the player plays (share of the club's
 * matches) and the club's win rate, ranked against players in the same position. The best in each
 * position costs the top of the range, a player who has not played costs the bottom. Rounded to 0.5m.
 */
export function startingPrices(
  players: { id: string; position: Position; stats: SeasonStats | null; clubMatches: number; clubCleanSheetRate: number; clubWinRate: number }[],
): Map<string, number> {
  const value = (p: (typeof players)[number]) => {
    const s = p.stats;
    if (!s || !s.appearances) return 0;
    const regular = Math.min(1, s.appearances / Math.max(1, p.clubMatches));
    const ppm = pointsPerMatch(p.position, s, p.clubCleanSheetRate);
    // Expected points over a match the player is picked for, nudged by how strong the club is.
    return ppm * (0.4 + 0.6 * regular) * (0.85 + 0.3 * p.clubWinRate);
  };
  const out = new Map<string, number>();
  for (const pos of ['GK', 'DEF', 'MID', 'FWD'] as Position[]) {
    const group = players.filter((p) => p.position === pos).map((p) => ({ id: p.id, v: value(p) }));
    const played = group.filter((g) => g.v > 0).sort((a, b) => a.v - b.v);
    const [lo, hi] = PRICE_RANGE[pos];
    for (const g of group) {
      if (g.v <= 0) {
        out.set(g.id, lo);
        continue;
      }
      // Rank (0..1) in the position, curved so only the real stars reach the top prices.
      const rank = played.length > 1 ? played.findIndex((x) => x.id === g.id) / (played.length - 1) : 0.5;
      const curved = Math.pow(rank, 2.2);
      out.set(g.id, Math.round((lo + 5 + (hi - lo - 5) * curved) / 5) * 5);
    }
  }
  return out;
}
