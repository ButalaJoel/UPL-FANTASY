import clsx from 'clsx';
import { useEffect, useState } from 'react';

// Brand loading graphics for UPL Fantasy. All motion is CSS, no extra packages.
// Users who ask for reduced motion get still versions (see the media query at the end).

export const LOADER_CSS = `
.upl-spin{animation:upl-rot 1.1s linear infinite;transform-origin:50% 50%}
.upl-spin-rev{animation:upl-rot 1.7s linear infinite reverse;transform-origin:50% 50%}
.upl-dash{stroke-dasharray:107;animation:upl-dash 1.5s ease-in-out infinite}
.upl-orbit{animation:upl-rot 1.25s cubic-bezier(.55,.1,.45,.9) infinite;transform-origin:32px 32px}
.upl-breathe{animation:upl-breathe 1.5s ease-in-out infinite;transform-origin:32px 32px}
.upl-ball{animation:upl-bounce .9s cubic-bezier(.5,0,.5,1) infinite}
.upl-ball-spin{animation:upl-rot 1.8s linear infinite;transform-origin:50% 50%}
.upl-shadow{animation:upl-shadow .9s cubic-bezier(.5,0,.5,1) infinite;transform-origin:50% 50%}
.upl-live{animation:upl-live 1.2s ease-out infinite}
.upl-digit{animation:upl-digit 1.2s steps(1) infinite}
.upl-shimmer{background:linear-gradient(100deg,rgba(11,26,20,.06) 30%,rgba(14,124,102,.16) 50%,rgba(11,26,20,.06) 70%);background-size:300% 100%;animation:upl-shimmer 1.4s linear infinite}
.upl-msg{animation:upl-msg 2.4s ease-in-out infinite}
@keyframes upl-rot{to{transform:rotate(360deg)}}
@keyframes upl-dash{0%{stroke-dashoffset:107}50%{stroke-dashoffset:0}100%{stroke-dashoffset:-107}}
@keyframes upl-breathe{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.92);opacity:.85}}
@keyframes upl-bounce{0%,100%{transform:translateY(-46px)}50%{transform:translateY(0)}}
@keyframes upl-shadow{0%,100%{transform:scaleX(.45);opacity:.25}50%{transform:scaleX(1);opacity:.55}}
@keyframes upl-live{0%{box-shadow:0 0 0 0 rgba(228,87,46,.6)}100%{box-shadow:0 0 0 10px rgba(228,87,46,0)}}
@keyframes upl-digit{0%{opacity:1}50%{opacity:.25}}
@keyframes upl-shimmer{from{background-position:100% 0}to{background-position:0 0}}
@keyframes upl-msg{0%{opacity:0;transform:translateY(6px)}15%,85%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-6px)}}
@media (prefers-reduced-motion: reduce){
  .upl-spin,.upl-spin-rev,.upl-dash,.upl-orbit,.upl-breathe,.upl-ball,.upl-ball-spin,.upl-shadow,.upl-live,.upl-digit,.upl-shimmer,.upl-msg{animation:none}
  .upl-dash{stroke-dashoffset:0}
}`;

let injected = false;
function useLoaderCss() {
  useEffect(() => {
    if (injected || typeof document === 'undefined') return;
    const el = document.createElement('style');
    el.dataset.upl = 'loaders';
    el.textContent = LOADER_CSS;
    document.head.appendChild(el);
    injected = true;
  }, []);
}

/** Small inline spinner: a teal arc and a gold arc chasing each other round the centre circle. */
export function BrandSpinner({ size = 20, className }: { size?: number; className?: string }) {
  useLoaderCss();
  return (
    <svg width={className ? undefined : size} height={className ? undefined : size} viewBox="0 0 64 64" className={className} role="status" aria-label="Loading">
      <circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="8" />
      <g className="upl-spin"><circle cx="32" cy="32" r="24" fill="none" stroke="#0E7C66" strokeWidth="8" strokeLinecap="round" strokeDasharray="40 111" /></g>
      <g className="upl-spin-rev"><circle cx="32" cy="32" r="24" fill="none" stroke="#F2B705" strokeWidth="8" strokeLinecap="round" strokeDasharray="14 137" /></g>
    </svg>
  );
}

/** The app mark with its ring drawing on a loop and a gold comet orbiting. Use for app start and full-page waits. */
export function MarkLoader({ size = 96 }: { size?: number }) {
  useLoaderCss();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="status" aria-label="Loading">
      <rect width="64" height="64" rx="16" fill="#0B1A14" />
      <circle cx="32" cy="32" r="17" fill="none" stroke="#0E7C66" strokeOpacity=".25" strokeWidth="5" />
      <circle className="upl-dash" cx="32" cy="32" r="17" fill="none" stroke="#0E7C66" strokeWidth="5" strokeLinecap="round" transform="rotate(-90 32 32)" />
      <g className="upl-orbit"><circle cx="32" cy="15" r="3.2" fill="#F2B705" /></g>
      <g className="upl-breathe"><path d="M24 19v14a8 8 0 0 0 16 0V19" stroke="#F2B705" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>
    </svg>
  );
}

const SPLASH_LINES = ['Warming up', 'Checking the line-ups', 'Loading match data'];

/** Full-screen start screen shown while the app boots. */
export function SplashLoader({ name = 'UPL Fantasy' }: { name?: string }) {
  useLoaderCss();
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((n) => (n + 1) % SPLASH_LINES.length), 2400);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-ink text-white" style={{ background: 'radial-gradient(ellipse 70% 45% at 50% 40%,#123a2d 0%,#0B1A14 55%,#050d0a 100%)' }}>
      <MarkLoader size={112} />
      <p className="font-display text-2xl font-extrabold tracking-tight">{name}</p>
      <p key={i} className="upl-msg font-mono text-xs text-pitch-100/70">{SPLASH_LINES[i]}…</p>
    </div>
  );
}

/** A football bouncing on its shadow. For empty states that are still fetching. */
export function BallLoader({ label }: { label?: string }) {
  useLoaderCss();
  return (
    <div className="flex flex-col items-center gap-3 py-10" role="status" aria-label={label ?? 'Loading'}>
      <div className="relative h-20 w-14">
        <div className="upl-ball absolute bottom-3 left-1/2 -ml-6 h-12 w-12">
          <svg viewBox="0 0 48 48" className="upl-ball-spin h-12 w-12">
            <defs><clipPath id="upl-ball-clip"><circle cx="24" cy="24" r="21" /></clipPath></defs>
            <circle cx="24" cy="24" r="22" fill="#fff" />
            <g clipPath="url(#upl-ball-clip)" fill="#0B1A14">
              <path d="M24.0,17.0 L30.7,21.8 L28.1,29.7 L19.9,29.7 L17.3,21.8Z" />
              <path d="M24.0,16.5 L31.1,21.7 L28.4,30.1 L19.6,30.1 L16.9,21.7Z" />
              <path d="M33.1,11.5 L30.7,4.2 L36.9,-0.3 L43.1,4.2 L40.8,11.5Z M38.7,28.8 L44.9,24.3 L51.1,28.8 L48.7,36.1 L41.1,36.1Z M24.0,39.5 L30.2,44.0 L27.8,51.3 L20.2,51.3 L17.8,44.0Z M9.3,28.8 L6.9,36.1 L-0.7,36.1 L-3.1,28.8 L3.1,24.3Z M14.9,11.5 L7.2,11.5 L4.9,4.2 L11.1,-0.3 L17.3,4.2Z" />
              <path d="M24.0,17.0 L24.0,7.5 M30.7,21.8 L39.7,18.9 M28.1,29.7 L33.7,37.3 M19.9,29.7 L14.3,37.3 M17.3,21.8 L8.3,18.9 M24.0,7.5 L32.2,3.6 M24.0,7.5 L15.8,3.6 M39.7,18.9 L45.9,25.5 M39.7,18.9 L40.9,9.9 M33.7,37.3 L29.3,45.3 M33.7,37.3 L42.7,35.7 M14.3,37.3 L5.3,35.7 M14.3,37.3 L18.7,45.3 M8.3,18.9 L7.1,9.9 M8.3,18.9 L2.1,25.5" stroke="#0B1A14" strokeWidth="1.6" fill="none" />
            </g>
            <circle cx="24" cy="24" r="22" fill="none" stroke="#0B1A14" strokeWidth="2.5" />
          </svg>
        </div>
        <div className="upl-shadow absolute bottom-0 left-1/2 -ml-6 h-2 w-12 rounded-full bg-ink/40" />
      </div>
      {label && <p className="text-sm text-ink/50">{label}…</p>}
    </div>
  );
}

/** Match-centre placeholder while the live score loads: a LIVE pill and a blinking scoreboard. */
export function LiveScoreLoader({ home = 'HOM', away = 'AWY' }: { home?: string; away?: string }) {
  useLoaderCss();
  return (
    <div className="inline-flex items-center gap-3 rounded-full bg-ink px-4 py-2 font-mono text-sm text-white" role="status" aria-label="Loading live score">
      <span className="upl-live inline-block h-2.5 w-2.5 rounded-full bg-clay" />
      <span className="font-display font-bold">{home}</span>
      <span className="upl-digit rounded bg-white/10 px-2 py-0.5 text-gold">– : –</span>
      <span className="font-display font-bold">{away}</span>
    </div>
  );
}

/** Grey placeholder block with a pitch-green shimmer. Build card skeletons from these. */
export function Skeleton({ className }: { className?: string }) {
  useLoaderCss();
  return <div className={clsx('upl-shimmer rounded-lg', className)} />;
}

/** A ready-made match card skeleton. */
export function MatchCardSkeleton() {
  return (
    <div className="card flex items-center gap-3 p-4" aria-hidden="true">
      <Skeleton className="h-10 w-10 rounded-full" />
      <div className="flex-1 space-y-2"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
      <Skeleton className="h-8 w-14" />
      <div className="flex-1 space-y-2"><Skeleton className="ml-auto h-3 w-3/4" /><Skeleton className="ml-auto h-3 w-1/2" /></div>
      <Skeleton className="h-10 w-10 rounded-full" />
    </div>
  );
}
