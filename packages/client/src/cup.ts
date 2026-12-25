/** Knockout cups shared by web and mobile: the full bracket, and how my cup run is going. No React. */
import { cupRoundName } from '@kiwanja/core';
import type { CupFixtureRow, CupResponse, MyCup } from './types';

export interface CupSide {
  teamId: string | null;
  /** Team name, "Bye", or "To be decided" in a round not drawn yet. */
  name: string;
  manager: string | null;
  seed: number | null;
  score: number | null;
  outcome: 'won' | 'lost' | null;
  mine: boolean;
}
export interface CupTieView {
  key: string;
  sides: [CupSide, CupSide];
  drawn: boolean;
  bye: boolean;
  live: boolean;
  mine: boolean;
}
export interface CupRound {
  round: number;
  name: string;
  gameweekNumber: number;
  drawn: boolean;
  ties: CupTieView[];
}

const undecided: CupSide = { teamId: null, name: 'To be decided', manager: null, seed: null, score: null, outcome: null, mine: false };

/** Every round to the final. Rounds not drawn yet have placeholder ties, so the whole path is visible. */
export function cupBracket(data: CupResponse): CupRound[] {
  const first = data.fixtures.filter((f) => f.round === 1).length;
  if (!first) return [];
  const side = (f: CupFixtureRow, id: string | null, seed: number | null, score: number | null): CupSide => ({
    teamId: id,
    name: id ? data.teams[id]?.name ?? 'Team removed' : 'Bye',
    manager: id ? data.teams[id]?.user.displayName ?? null : null,
    seed,
    score: id && f.gameweekStatus !== 'UPCOMING' ? score : null,
    outcome: f.winnerId && id ? (f.winnerId === id ? 'won' : 'lost') : null,
    mine: !!id && id === data.myTeamId,
  });
  return Array.from({ length: Math.log2(first) + 1 }, (_, i) => {
    const round = i + 1;
    const size = first / 2 ** i;
    const drawn = data.fixtures.filter((f) => f.round === round);
    const ties = drawn.length
      ? drawn.map((f): CupTieView => {
          const sides: [CupSide, CupSide] = [side(f, f.teamAId, f.seedA, f.liveA), side(f, f.teamBId, f.seedB, f.liveB)];
          return { key: f.id, sides, drawn: true, bye: !f.teamAId || !f.teamBId, live: f.gameweekStatus === 'LIVE' && !f.winnerId, mine: sides.some((s) => s.mine) };
        })
      : Array.from({ length: size }, (_, t): CupTieView => ({ key: `${round}-${t}`, sides: [undecided, undecided], drawn: false, bye: false, live: false, mine: false }));
    return { round, name: cupRoundName(size * 2), gameweekNumber: drawn[0]?.gameweekNumber ?? data.cup.startGameweek + i, drawn: drawn.length > 0, ties };
  });
}

export type CupRun = { state: 'OUTSIDE' | 'BYE' | 'PLAYING' | 'THROUGH' | 'OUT' | 'WINNER'; title: string; detail: string; tie: CupTieView | null };

/** My cup run in one line, with my latest tie. Null when signed out or without a team. */
export function cupRun(data: CupResponse, rounds: CupRound[] = cupBracket(data)): CupRun | null {
  if (!data.myTeamId) return null;
  const round = [...rounds].reverse().find((r) => r.ties.some((t) => t.mine));
  if (!round) return { state: 'OUTSIDE', title: 'Your team is not in this cup', detail: 'Teams are entered when the first round is drawn.', tie: null };
  const tie = round.ties.find((t) => t.mine)!;
  const me = tie.sides.find((s) => s.mine)!;
  const rival = tie.sides.find((s) => !s.mine)!;
  if (data.cup.winnerTeamId === data.myTeamId) return { state: 'WINNER', title: 'You won the cup!', detail: `You beat ${rival.name} in the final.`, tie };
  if (me.outcome === 'lost') return { state: 'OUT', title: `Out in the ${round.name}`, detail: `${rival.name} knocked you out in Gameweek ${round.gameweekNumber}.`, tie };
  if (me.outcome === 'won') return { state: 'THROUGH', title: "You're through", detail: 'The next round is drawn when every tie in this one is decided.', tie };
  if (tie.bye) return { state: 'BYE', title: `${round.name}: you have a bye`, detail: `No rival in Gameweek ${round.gameweekNumber}. You go straight through.`, tie };
  return { state: 'PLAYING', title: `${round.name}: you play ${rival.name}`, detail: `Gameweek ${round.gameweekNumber}. The higher score goes through.`, tie };
}

/** One line about my run for the Leagues page. */
export function myCupLine({ status, tie }: Pick<MyCup, 'status' | 'tie'>): string {
  if (tie.result === 'LOST') return `Out in the ${tie.roundName}`;
  if (tie.result === 'WON') return status === 'FINISHED' ? 'Cup winner' : `Through from the ${tie.roundName}`;
  return tie.rival ? `${tie.roundName} · GW${tie.gameweekNumber} v ${tie.rival}` : `${tie.roundName} · bye in GW${tie.gameweekNumber}`;
}

export const cupStatusLabel = (c: { status: string; startGameweek: number }) =>
  c.status === 'FINISHED' ? 'Finished' : c.status === 'RUNNING' ? 'In progress' : `Starts GW${c.startGameweek}`;

export const CUP_RULES = [
  'Every team with a squad is entered automatically. If weeks are short, the best teams by points qualify.',
  'Each gameweek you face one rival. Your gameweek score, minus transfer hits, decides the tie.',
  'Level on points? The higher season total goes through, then the better seed.',
  'If the bracket is not full, the best seeds get a bye to the next round.',
];
