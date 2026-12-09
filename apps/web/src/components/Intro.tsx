import { BRAND } from '@kiwanja/client';
import { useEffect, useState } from 'react';

const KEY = 'upl.intro.v1';

/**
 * Launch animation, played once per browser session: the league mark pops in with a pulse ring,
 * a black-yellow-red stripe sweeps across, the league name rises, then everything fades out.
 * Our own animation in league colours; it does not copy any other league's intro.
 */
export function Intro() {
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem(KEY);
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!show) return;
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* private mode */
    }
    const t = setTimeout(() => setShow(false), 2700);
    return () => clearTimeout(t);
  }, [show]);
  if (!show) return null;
  return (
    <div className="intro fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-ink" onClick={() => setShow(false)} role="presentation">
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 42%, rgba(200,16,46,.35), transparent 55%)' }} />
      <div className="intro-stripe pointer-events-none absolute inset-y-0 left-0 w-[160%]" style={{ animationDelay: '.05s' }}>
        <div className="absolute inset-y-0 left-1/3 w-24 bg-gold/90" />
        <div className="absolute inset-y-0 left-[calc(33%+7rem)] w-24 bg-pitch/90" />
      </div>
      <div className="relative flex items-center justify-center">
        <span className="intro-ring absolute h-36 w-36 rounded-full border-4 border-gold/70" />
        <span className="intro-ring absolute h-36 w-36 rounded-full border-4 border-pitch/70" style={{ animationDelay: '.75s' }} />
        <img src={BRAND.logoWeb} alt={BRAND.league} className="intro-logo relative h-36 w-36 object-contain drop-shadow-2xl" />
      </div>
      <div className="intro-rise mt-8 font-display text-4xl font-extrabold tracking-tight text-white" style={{ animationDelay: '.8s' }}>
        {BRAND.wordmark}
      </div>
      <div className="intro-rise mt-1 text-xs font-bold uppercase tracking-[0.35em] text-gold" style={{ animationDelay: '1s' }}>
        {BRAND.league}
      </div>
      <div className="intro-rise absolute bottom-0 left-0 right-0 flex h-1.5" style={{ animationDelay: '1.2s' }}>
        <span className="flex-1 bg-ink-600" />
        <span className="flex-1 bg-gold" />
        <span className="flex-1 bg-pitch" />
      </div>
    </div>
  );
}
