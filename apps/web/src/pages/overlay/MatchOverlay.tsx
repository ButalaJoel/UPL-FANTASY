import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { GoalAlert, LowerThird, ScoreBug, useGoalWatcher, type LowerThirdKind } from '../../components/broadcast';
import { useMatchRoom } from '../../hooks/live';
import { api } from '../../lib/api';
import { STATUS_LABEL, isLive, shortName } from '../../lib/format';
import { useMatchClock, type MatchEventRow, type MatchStateResponse } from '../../lib/match';

// Transparent 1920x1080 page for OBS, vMix or any streaming tool that takes a "browser source".
// It shows the score bug all match and plays lower thirds as events are logged in Data Ops.
// /overlay/match/:id  live match      /overlay/demo  scripted demo with made-up clubs, for pitches and testing

type Item = { key: string; kind: LowerThirdKind; side: 'HOME' | 'AWAY' | null; minute: number | null; lines: { text: string; tone?: 'in' | 'out' }[] };

const KIND: Record<string, LowerThirdKind> = { GOAL: 'GOAL', SUBSTITUTION: 'SUB', YELLOW_CARD: 'YELLOW', RED_CARD: 'RED', VAR_CHECK: 'VAR' };

function toItem(e: MatchEventRow): Item | null {
  const kind = KIND[e.code];
  if (!kind) return null;
  const n = (p: MatchEventRow['player']) => (p ? shortName(p) : '');
  const lines = kind === 'SUB' ? [{ text: n(e.secondaryPlayer), tone: 'in' as const }, { text: n(e.player), tone: 'out' as const }] : [{ text: n(e.player) || e.code.replace(/_/g, ' ') }];
  return { key: e.id, kind, side: e.side, minute: e.minute, lines };
}

function useTransparentPage() {
  useEffect(() => {
    const prev = document.body.style.background;
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    return () => {
      document.body.style.background = prev;
    };
  }, []);
}

function useQueue() {
  const [queue, setQueue] = useState<Item[]>([]);
  useEffect(() => {
    if (!queue.length) return;
    const id = window.setTimeout(() => setQueue((q) => q.slice(1)), 6000);
    return () => window.clearTimeout(id);
  }, [queue]);
  return [queue[0], (items: Item[]) => items.length && setQueue((q) => [...q, ...items])] as const;
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="relative h-[1080px] w-[1920px] overflow-hidden">{children}</div>;
}

export function MatchOverlayPage() {
  useTransparentPage();
  const { id } = useParams();
  useMatchRoom(id);
  const { data } = useQuery({ queryKey: ['match', id], queryFn: () => api<MatchStateResponse>(`/matches/${id}`), refetchInterval: 15000 });
  const clock = useMatchClock(data);
  const [goal, clearGoal] = useGoalWatcher(data?.fixture.homeScore, data?.fixture.awayScore);
  const [current, push] = useQueue();
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!data) return;
    if (!seen.current) {
      seen.current = new Set(data.events.map((e) => e.id));
      return;
    }
    const fresh = data.events.filter((e) => !seen.current!.has(e.id)).sort((a, b) => a.sequence - b.sequence);
    fresh.forEach((e) => seen.current!.add(e.id));
    push(fresh.map(toItem).filter((x): x is Item => !!x && x.kind !== 'GOAL'));
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return null;
  const f = data.fixture;
  const label = f.status === 'FIRST_HALF' || f.status === 'SECOND_HALF' ? clock.label : STATUS_LABEL[f.status];
  const scorer = goal ? [...data.events].filter((e) => e.side === goal.side && e.code === 'GOAL').sort((a, b) => b.sequence - a.sequence)[0] : undefined;
  return (
    <Frame>
      <div className="absolute left-16 top-12 origin-top-left scale-[1.8]">
        <ScoreBug home={f.homeClub} away={f.awayClub} homeScore={f.homeScore} awayScore={f.awayScore} clock={label} goalSide={goal?.side} goalKey={goal?.key} />
      </div>
      {current && (
        <div key={current.key} className="absolute bottom-20 left-16 origin-bottom-left scale-[1.6]">
          <LowerThird club={current.side === 'HOME' ? f.homeClub : current.side === 'AWAY' ? f.awayClub : null} kind={current.kind} minute={current.minute} lines={current.lines} />
        </div>
      )}
      {goal && isLive(f.status) && (
        <GoalAlert key={goal.key} club={goal.side === 'HOME' ? f.homeClub : f.awayClub} scorer={scorer?.player ? shortName(scorer.player) : null} minute={scorer?.minute ?? null} scoreline={`${f.homeClub.shortName} ${f.homeScore}–${f.awayScore} ${f.awayClub.shortName}`} onDone={clearGoal} />
      )}
    </Frame>
  );
}

const DEMO_HOME = { shortName: 'LCF', name: 'Lake City FC', primaryColor: '#D7263D', secondaryColor: '#ffffff' };
const DEMO_AWAY = { shortName: 'NIL', name: 'Nile Stars', primaryColor: '#1B6FE0', secondaryColor: '#ffffff' };
const DEMO_SCRIPT: (Item & { at: number; score?: [number, number] })[] = [
  { at: 4, key: 'y1', kind: 'YELLOW', side: 'AWAY', minute: 58, lines: [{ text: 'A. Namuli' }] },
  { at: 12, key: 'g1', kind: 'GOAL', side: 'HOME', minute: 64, lines: [{ text: 'D. Okello' }], score: [1, 0] },
  { at: 20, key: 's1', kind: 'SUB', side: 'HOME', minute: 70, lines: [{ text: 'T. Kizito', tone: 'in' }, { text: 'B. Mugisha', tone: 'out' }] },
  { at: 28, key: 'v1', kind: 'VAR', side: null, minute: 77, lines: [{ text: 'Possible penalty' }] },
  { at: 36, key: 'r1', kind: 'RED', side: 'AWAY', minute: 83, lines: [{ text: 'J. Wanyama' }] },
];

/** Scripted demo of the overlay, looping every 44 seconds. No backend needed. */
export function OverlayDemoPage() {
  useTransparentPage();
  // ?t=20 freezes the demo at that second (for screenshots and pitch decks)
  const fixed = Number(new URLSearchParams(window.location.search).get('t'));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (fixed) return;
    const id = window.setInterval(() => setTick((x) => (x + 1) % 44), 1000);
    return () => window.clearInterval(id);
  }, [fixed]);
  const t = fixed || tick;
  const past = DEMO_SCRIPT.filter((s) => s.at <= t);
  const score = past.reduce<[number, number]>((acc, s) => s.score ?? acc, [0, 0]);
  const current = [...past].reverse().find((s) => t - s.at < 6 && s.kind !== 'GOAL');
  const goal = past.find((s) => s.kind === 'GOAL' && t - s.at < 4);
  const minute = 57 + Math.floor(t / 1.6);
  return (
    <Frame>
      <div className="absolute left-16 top-12 origin-top-left scale-[1.8]">
        <ScoreBug home={DEMO_HOME} away={DEMO_AWAY} homeScore={score[0]} awayScore={score[1]} clock={`${minute}'`} goalSide={goal ? 'HOME' : null} goalKey={goal ? 1 : undefined} />
      </div>
      {current && (
        <div key={current.key} className="absolute bottom-20 left-16 origin-bottom-left scale-[1.6]">
          <LowerThird club={current.side === 'HOME' ? DEMO_HOME : current.side === 'AWAY' ? DEMO_AWAY : null} kind={current.kind} minute={current.minute} lines={current.lines} />
        </div>
      )}
      {goal && <GoalAlert key={goal.key} club={DEMO_HOME} scorer="D. Okello" minute={64} scoreline={`LCF ${score[0]}–${score[1]} NIL`} onDone={() => undefined} />}
    </Frame>
  );
}
