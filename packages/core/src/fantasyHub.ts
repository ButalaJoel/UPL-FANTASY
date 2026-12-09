import type { Position } from './football.js';

/**
 * Pure helpers behind the Fantasy home page: the Team of the Week and fixture difficulty.
 * Kept here so the API, web and mobile all agree on the numbers.
 */

export interface ScoredPlayer {
  id: string;
  position: Position;
  points: number;
}

export interface BestXI<P extends ScoredPlayer> {
  formation: string;
  players: P[];
  total: number;
}

/**
 * The highest-scoring eleven that fits one of the allowed formations ("D-M-F", always one keeper).
 * Ties keep the input order, so callers can sort by a tie-breaker first.
 */
export function bestXI<P extends ScoredPlayer>(players: P[], formations: string[]): BestXI<P> | null {
  const by = (pos: Position) => players.filter((p) => p.position === pos).sort((a, b) => b.points - a.points);
  const pools = { GK: by('GK'), DEF: by('DEF'), MID: by('MID'), FWD: by('FWD') };
  let best: BestXI<P> | null = null;
  for (const f of formations) {
    const [d, m, fw] = f.split('-').map(Number);
    if (pools.GK.length < 1 || pools.DEF.length < d || pools.MID.length < m || pools.FWD.length < fw) continue;
    const xi = [pools.GK[0], ...pools.DEF.slice(0, d), ...pools.MID.slice(0, m), ...pools.FWD.slice(0, fw)];
    const total = xi.reduce((s, p) => s + p.points, 0);
    if (!best || total > best.total) best = { formation: f, players: xi, total };
  }
  return best;
}

/**
 * Fixture difficulty from 1 (easiest) to 5 (hardest), from the opponent's place in the table.
 * Playing away makes a match a little harder: the boundary moves by a tenth of the league.
 */
export function fixtureDifficulty(opponentRank: number, clubCount: number, home: boolean): 1 | 2 | 3 | 4 | 5 {
  if (clubCount < 2) return 3;
  const strength = 1 - (opponentRank - 1) / (clubCount - 1); // 1 = top of the table, 0 = bottom
  const adjusted = Math.min(1, Math.max(0, strength + (home ? -0.1 : 0.1)));
  return (1 + Math.min(4, Math.floor(adjusted * 5))) as 1 | 2 | 3 | 4 | 5;
}
