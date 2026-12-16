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

.upl-md-ball{animation:upl-md-ball 1s cubic-bezier(.6,0,.9,.6) both}
.upl-md-title{animation:upl-md-title .5s cubic-bezier(.2,1.4,.4,1) .85s both}
.upl-md-num{animation:upl-ga-crest .55s cubic-bezier(.2,1.6,.4,1) 1s both}
.upl-md-line{animation:upl-md-line .45s cubic-bezier(.3,.7,.3,1) 1.3s both;transform-origin:0 50%}
.upl-md-sub{animation:upl-ga-name .45s ease 1.45s both}
.upl-slide-l{animation:upl-slide-l .5s cubic-bezier(.3,.7,.3,1) both}
.upl-slide-r{animation:upl-slide-r .5s cubic-bezier(.3,.7,.3,1) both}
.upl-pop{animation:upl-ga-crest .45s cubic-bezier(.2,1.6,.4,1) both}
.upl-rise{animation:upl-rise .4s cubic-bezier(.3,.7,.3,1) both}
@keyframes upl-md-ball{from{transform:translate(40%,-30%) scale(.1) rotate(0)}85%{opacity:1}to{transform:translate(-10%,10%) scale(5) rotate(540deg);opacity:0}}
@keyframes upl-md-title{from{opacity:0;letter-spacing:.5em;transform:scale(1.5)}to{opacity:1}}
@keyframes upl-md-line{from{transform:scaleX(0)}to{transform:none}}
@keyframes upl-slide-l{from{opacity:0;transform:translateX(-110%)}to{opacity:1;transform:none}}
@keyframes upl-slide-r{from{opacity:0;transform:translateX(110%)}to{opacity:1;transform:none}}
@keyframes upl-rise{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.upl-md-ball{display:none}.upl-md-title,.upl-md-num,.upl-md-line,.upl-md-sub,.upl-slide-l,.upl-slide-r,.upl-pop,.upl-rise{animation:none}}

.upl-lt{animation:upl-lt 6s cubic-bezier(.3,.7,.3,1) both}
.upl-lt-bar{animation:upl-md-line .5s cubic-bezier(.3,.7,.3,1) both}
.upl-potm-num{animation:upl-potm-num .9s cubic-bezier(.2,1.2,.4,1) .1s both}
@keyframes upl-lt{0%{opacity:0;transform:translateX(-60px)}8%,90%{opacity:1;transform:none}100%{opacity:0;transform:translateX(-30px)}}
@keyframes upl-potm-num{from{opacity:0;transform:scale(1.8)}to{opacity:.18;transform:none}}
@media (prefers-reduced-motion: reduce){.upl-lt,.upl-lt-bar,.upl-potm-num{animation:none}}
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

const BALL = (
  <svg viewBox="0 0 48 48" className="h-full w-full">
    <circle cx="24" cy="24" r="22" fill="#fff" />
    <path d="M24,17 L30.7,21.8 L28.1,29.7 L19.9,29.7 L17.3,21.8Z M33.1,11.5 L30.7,4.2 L36.9,-0.3 L43.1,4.2 L40.8,11.5Z M38.7,28.8 L44.9,24.3 L51.1,28.8 L48.7,36.1 L41.1,36.1Z M24,39.5 L30.2,44 L27.8,51.3 L20.2,51.3 L17.8,44Z M9.3,28.8 L6.9,36.1 L-0.7,36.1 L-3.1,28.8 L3.1,24.3Z M14.9,11.5 L7.2,11.5 L4.9,4.2 L11.1,-0.3 L17.3,4.2Z" fill="#0B1A14" clipPath="circle(21px at 24px 24px)" />
    <circle cx="24" cy="24" r="22" fill="none" stroke="#0B1A14" strokeWidth="2" />
  </svg>
);

/** Matchday intro banner: a ball flies at the camera, then the matchday number locks on. Plays once when it mounts. */
export function MatchdayBanner({ number, subtitle }: { number: number; subtitle?: string }) {
  useCss();
  return (
    <section className="relative overflow-hidden rounded-3xl px-6 py-8 text-center text-white shadow-card" style={{ background: 'radial-gradient(ellipse 80% 70% at 50% 30%,#123a2d 0%,#0B1A14 60%,#050d0a 100%)' }} aria-label={`Matchday ${number}`}>
      <div className="upl-md-ball pointer-events-none absolute left-1/2 top-1/2 h-12 w-12" aria-hidden="true">{BALL}</div>
      <p className="upl-md-title font-display text-2xl font-extrabold tracking-[.08em]">MATCHDAY</p>
      <p className="upl-md-num font-display text-7xl font-extrabold leading-none tracking-tighter text-gold">{number}</p>
      <div className="upl-md-line mx-auto mt-3 h-1 w-24 rounded bg-gold" />
      {subtitle && <p className="upl-md-sub mt-3 font-mono text-xs text-pitch-100/80">{subtitle}</p>}
    </section>
  );
}

type ResultFixture = { id: string; homeScore: number; awayScore: number; homeClub: ClubLike; awayClub: ClubLike };

/** Full-time result cards, one per match, each split in the two clubs' colours. Cards slide in one after another. */
export function ResultsStack({ fixtures, onOpen }: { fixtures: ResultFixture[]; onOpen?: (id: string) => void }) {
  useCss();
  return (
    <div className="space-y-2">
      {fixtures.map((f, i) => (
        <button key={f.id} type="button" onClick={() => onOpen?.(f.id)} className={`${i % 2 ? 'upl-slide-r' : 'upl-slide-l'} flex h-14 w-full overflow-hidden rounded-2xl text-left font-display font-extrabold text-white shadow-card`} style={{ animationDelay: `${i * 0.12}s` }}>
          <span className="flex flex-1 items-center gap-2 px-3" style={{ background: f.homeClub.primaryColor }}>
            <ClubCrest club={f.homeClub} size={26} /> {f.homeClub.shortName}
          </span>
          <span className="upl-pop flex w-20 items-center justify-center bg-ink text-xl tabular-nums" style={{ animationDelay: `${i * 0.12 + 0.3}s` }}>
            {f.homeScore}<span className="mx-1 text-gold">–</span>{f.awayScore}
          </span>
          <span className="flex flex-1 items-center justify-end gap-2 px-3" style={{ background: f.awayClub.primaryColor }}>
            {f.awayClub.shortName} <ClubCrest club={f.awayClub} size={26} />
          </span>
        </button>
      ))}
    </div>
  );
}

type XiRow = { id: string; playerId: string; shirtNumber: number | null; position: string; player: { firstName: string; lastName: string } };
const LINE_Y: Record<string, number> = { GK: 88, DEF: 68, MID: 44, FWD: 18 };

/** Club-coloured Starting XI card: names stagger in beside a small pitch with the shape the positions make. */
export function StartingXI({ club, rows, renderRow }: { club: ClubLike; rows: XiRow[]; renderRow?: (r: XiRow, i: number) => ReactNodeLike }) {
  useCss();
  const lines: Record<string, XiRow[]> = { GK: [], DEF: [], MID: [], FWD: [] };
  rows.forEach((r) => (lines[r.position] ?? lines.MID).push(r));
  const counts = [lines.DEF.length, lines.MID.length, lines.FWD.length].filter(Boolean).join('-');
  return (
    <div className="overflow-hidden rounded-2xl text-white" style={{ background: club.primaryColor }}>
      <div className="flex items-end justify-between px-4 pt-4">
        <div className="upl-slide-l">
          <p className="font-display text-3xl font-extrabold leading-[.85] tracking-tight">STARTING<br />XI</p>
          <p className="mt-1 font-mono text-[11px] opacity-80">{(club.name ?? club.shortName).toUpperCase()}{counts && ` · ${counts}`}</p>
        </div>
        <ClubCrest club={club} size={40} />
      </div>
      <div className="flex gap-3 p-4">
        <ol className="flex-1 space-y-1">
          {rows.map((r, i) => (
            <li key={r.id} className="upl-rise flex items-center gap-2 text-sm font-semibold" style={{ animationDelay: `${0.15 + i * 0.06}s` }}>
              {renderRow ? renderRow(r, i) : (<><span className="inline-flex h-6 w-7 items-center justify-center rounded-md bg-white font-mono text-xs font-bold" style={{ color: club.primaryColor }}>{r.shirtNumber ?? '–'}</span>{r.player.firstName.charAt(0)}. {r.player.lastName}</>)}
            </li>
          ))}
        </ol>
        <div className="relative h-48 w-28 shrink-0 rounded-xl border-2 border-white/50 bg-black/15" aria-hidden="true">
          <div className="absolute inset-x-0 top-1/2 border-t-2 border-white/40" />
          {Object.entries(lines).flatMap(([pos, list]) =>
            list.map((r, j) => (
              <span key={r.id} className="upl-pop absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white font-mono text-[9px] font-bold" style={{ left: `${((j + 1) / (list.length + 1)) * 100}%`, top: `${LINE_Y[pos] ?? 50}%`, color: club.primaryColor, animationDelay: `${0.3 + j * 0.05}s` }}>
                {r.shirtNumber ?? ''}
              </span>
            )),
          )}
        </div>
      </div>
    </div>
  );
}
type ReactNodeLike = import('react').ReactNode;

export type LowerThirdKind = 'GOAL' | 'SUB' | 'YELLOW' | 'RED' | 'VAR';
const KIND_STYLE: Record<LowerThirdKind, { label: string; bg: string; fg: string }> = {
  GOAL: { label: 'GOAL', bg: '#F2B705', fg: '#0B1A14' },
  SUB: { label: 'SUB', bg: '#0E7C66', fg: '#ffffff' },
  YELLOW: { label: 'YELLOW', bg: '#FFD400', fg: '#0B1A14' },
  RED: { label: 'RED', bg: '#E4572E', fg: '#ffffff' },
  VAR: { label: 'VAR CHECK', bg: '#3A86FF', fg: '#ffffff' },
};

/** Broadcast lower third: club stripe, event tag, one or two lines. Plays in and out over six seconds. */
export function LowerThird({ club, kind, minute, lines }: { club?: ClubLike | null; kind: LowerThirdKind; minute?: number | null; lines: { text: string; tone?: 'in' | 'out' }[] }) {
  useCss();
  const k = KIND_STYLE[kind];
  return (
    <div className="upl-lt flex items-stretch overflow-hidden rounded-2xl bg-white text-ink shadow-[0_20px_40px_-12px_rgba(0,0,0,.6)]" role="status">
      <span className="upl-lt-bar w-3" style={{ background: club?.primaryColor ?? '#0B1A14' }} />
      <span className="flex items-center px-5 font-display text-xl font-extrabold tracking-wider" style={{ background: k.bg, color: k.fg }}>{k.label}</span>
      {club && <span className="flex items-center px-4"><ClubCrest club={club} size={44} /></span>}
      <span className="flex flex-col justify-center gap-0.5 py-3 pr-6">
        {lines.map((l, i) => (
          <span key={i} className="flex items-center gap-2 font-display text-2xl font-extrabold leading-tight">
            {l.tone === 'in' && <span className="text-pitch">▲</span>}
            {l.tone === 'out' && <span className="text-clay">▼</span>}
            {l.text}
          </span>
        ))}
      </span>
      {minute != null && <span className="flex items-center bg-ink px-5 font-mono text-xl text-gold">{minute}'</span>}
    </div>
  );
}

/** Player of the match card in the club's colours, giant shirt number behind the name. */
export function PlayerOfTheMatch({ club, name, shirtNumber, stat, caption = 'Player of the match' }: { club: ClubLike; name: string; shirtNumber?: number | null; stat?: string; caption?: string }) {
  useCss();
  return (
    <section className="relative overflow-hidden rounded-3xl p-6 text-white shadow-card" style={{ background: `linear-gradient(135deg, ${club.primaryColor} 0%, color-mix(in srgb, ${club.primaryColor} 55%, #000) 100%)` }}>
      {shirtNumber != null && <span className="upl-potm-num pointer-events-none absolute -right-4 -top-10 font-display text-[11rem] font-extrabold leading-none" aria-hidden="true">{shirtNumber}</span>}
      <p className="upl-slide-l font-mono text-xs uppercase tracking-widest text-gold">{caption}</p>
      <div className="mt-3 flex items-center gap-3">
        <span className="upl-pop" style={{ animationDelay: '.25s' }}><ClubCrest club={club} size={52} /></span>
        <div>
          <p className="upl-rise font-display text-3xl font-extrabold leading-none tracking-tight" style={{ animationDelay: '.35s' }}>{name}</p>
          {stat && <p className="upl-rise mt-1 text-sm text-white/80" style={{ animationDelay: '.5s' }}>{stat}</p>}
        </div>
      </div>
    </section>
  );
}
