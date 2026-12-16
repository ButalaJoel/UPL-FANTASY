import { useCallback, useEffect, useRef, useState } from 'react';
import { ClubCrest } from './brand';

// Broadcast graphics for live matches: the score bug and the goal alert.
// Motion is CSS only. Users who ask for reduced motion get the same states without movement.

type ClubLike = { shortName: string; primaryColor: string; secondaryColor: string; name?: string };

const CSS = `
.upl-bug-flip{animation:upl-bug-flip 3.2s cubic-bezier(.3,.7,.3,1) both}
.upl-roll-in{animation:upl-roll-in .45s cubic-bezier(.3,.7,.3,1) both}
.upl-ga{animation:upl-ga-fade 4.2s ease both}
.upl-ga-bg{animation:upl-ga-wipe .45s cubic-bezier(.3,.7,.3,1) both}
.upl-ga-word{animation:upl-ga-word .6s cubic-bezier(.2,1.4,.4,1) .2s both}
.upl-ga-word2{animation:upl-ga-word .6s cubic-bezier(.2,1.4,.4,1) .35s both}
.upl-ga-crest{animation:upl-ga-crest .55s cubic-bezier(.2,1.6,.4,1) .5s both}
.upl-ga-name{animation:upl-ga-name .5s cubic-bezier(.3,.7,.3,1) .85s both}
.upl-ga-min{animation:upl-ga-crest .45s cubic-bezier(.2,1.6,.4,1) 1.1s both}
@keyframes upl-bug-flip{0%{transform:perspective(500px) rotateX(90deg)}10%,88%{transform:perspective(500px) rotateX(0)}100%{transform:perspective(500px) rotateX(-90deg)}}
@keyframes upl-roll-in{from{transform:translateY(100%)}to{transform:none}}
@keyframes upl-ga-fade{0%,88%{opacity:1}100%{opacity:0}}
@keyframes upl-ga-wipe{from{clip-path:circle(0 at 50% 50%)}to{clip-path:circle(150% at 50% 50%)}}
@keyframes upl-ga-word{from{opacity:0;transform:scale(2.2,.4)}to{opacity:1;transform:none}}
@keyframes upl-ga-crest{from{opacity:0;transform:scale(.2) rotate(-20deg)}to{opacity:1;transform:none}}
@keyframes upl-ga-name{from{opacity:0;transform:translateX(-60%)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.upl-bug-flip,.upl-roll-in,.upl-ga,.upl-ga-bg,.upl-ga-word,.upl-ga-word2,.upl-ga-crest,.upl-ga-name,.upl-ga-min{animation:none}}
`;
let injected = false;
function useCss() {
  useEffect(() => {
    if (injected || typeof document === 'undefined') return;
    const el = document.createElement('style');
    el.dataset.upl = 'broadcast';
    el.textContent = CSS;
    document.head.appendChild(el);
    injected = true;
  }, []);
}

/** Which side just scored, comparing the new score with the last one seen. Ignores the first render. */
export function useGoalWatcher(homeScore: number | undefined, awayScore: number | undefined) {
  const prev = useRef<{ h: number; a: number } | null>(null);
  const [goal, setGoal] = useState<{ side: 'HOME' | 'AWAY'; key: number } | null>(null);
  useEffect(() => {
    if (homeScore == null || awayScore == null) return;
    const p = prev.current;
    prev.current = { h: homeScore, a: awayScore };
    if (!p) return;
    if (homeScore > p.h) setGoal({ side: 'HOME', key: Date.now() });
    else if (awayScore > p.a) setGoal({ side: 'AWAY', key: Date.now() });
  }, [homeScore, awayScore]);
  const clear = useCallback(() => setGoal(null), []);
  return [goal, clear] as const;
}

/** Compact live scoreline: codes, score, clock. Flips to the scoring club's colour with GOAL when `goalSide` is set. */
export function ScoreBug({ home, away, homeScore, awayScore, clock, goalSide, goalKey }: {
  home: ClubLike; away: ClubLike; homeScore: number; awayScore: number; clock: string; goalSide?: 'HOME' | 'AWAY' | null; goalKey?: number;
}) {
  useCss();
  const score = `${homeScore}–${awayScore}`;
  const flipColor = goalSide === 'HOME' ? home.primaryColor : goalSide === 'AWAY' ? away.primaryColor : null;
  return (
    <div className="relative inline-flex h-10 items-stretch overflow-hidden rounded-xl bg-ink font-display text-sm font-extrabold text-white shadow-card" role="status" aria-live="polite" aria-label={`${home.shortName} ${homeScore}, ${away.shortName} ${awayScore}, ${clock}`}>
      <span className="flex items-center gap-2 px-3"><i className="block h-6 w-1 rounded" style={{ background: home.primaryColor }} />{home.shortName}</span>
      <span className="relative flex w-16 items-center justify-center overflow-hidden bg-gold text-ink tabular-nums">
        <span key={score} className="upl-roll-in">{score}</span>
      </span>
      <span className="flex items-center gap-2 px-3">{away.shortName}<i className="block h-6 w-1 rounded" style={{ background: away.primaryColor }} /></span>
      <span className="flex items-center bg-black/30 px-3 font-mono text-xs font-medium text-pitch-100">{clock}</span>
      {flipColor && (
        <span key={goalKey} className="upl-bug-flip absolute inset-0 flex items-center justify-center tracking-[.3em]" style={{ background: flipColor }}>GOAL</span>
      )}
    </div>
  );
}

/** Full-screen goal takeover. Closes itself after about four seconds, or on tap. */
export function GoalAlert({ club, scorer, minute, scoreline, onDone }: {
  club: ClubLike; scorer?: string | null; minute?: number | null; scoreline: string; onDone: () => void;
}) {
  useCss();
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const id = window.setTimeout(() => done.current(), 4200);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div className="upl-ga fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden text-white" onClick={onDone} role="alert" aria-label={`Goal for ${club.name ?? club.shortName}`}>
      <div className="upl-ga-bg absolute inset-0" style={{ background: `radial-gradient(circle at 50% 50%, ${club.primaryColor} 0%, color-mix(in srgb, ${club.primaryColor} 60%, #000) 100%)` }} />
      <div className="relative flex flex-col items-center">
        <div className="upl-ga-crest"><ClubCrest club={club} size={120} /></div>
        <p className="upl-ga-word font-display text-[28vw] font-extrabold leading-[.85] tracking-tighter md:text-[180px]">GOAL</p>
        <p className="upl-ga-word2 font-display text-[28vw] font-extrabold leading-[.85] tracking-tighter text-transparent md:text-[180px]" style={{ WebkitTextStroke: '2px rgba(255,255,255,.75)' }}>GOAL</p>
        {scorer && <p className="upl-ga-name mt-6 font-display text-3xl font-extrabold uppercase">{scorer}</p>}
        <p className="upl-ga-min mt-3 rounded-full bg-ink px-4 py-1.5 font-mono text-sm text-gold">{minute != null ? `${minute}'  ·  ` : ''}{scoreline}</p>
      </div>
    </div>
  );
}
