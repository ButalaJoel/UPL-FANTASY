import { BRAND, ONBOARDING_SLIDES, useAuth } from '@kiwanja/client';
import clsx from 'clsx';
import { BarChart3, Heart, Radio, Shirt } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LogoMark } from './brand';

const KEY = 'upl.onboarded.v1';
const ICONS = { heart: Heart, radio: Radio, 'stats-chart': BarChart3, shirt: Shirt } as const;

/** First-visit welcome slides with Join, Sign in and "Come back later". Shown once per browser. */
export function Onboarding() {
  const { user, loading } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (loading || user || loc.pathname !== '/') return;
    if (!localStorage.getItem(KEY)) setOpen(true);
  }, [loading, user, loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setI((n) => (n + 1) % ONBOARDING_SLIDES.length), 4500);
    return () => clearInterval(t);
  }, [open]);
  if (!open) return null;
  const close = (to?: string) => {
    localStorage.setItem(KEY, '1');
    setOpen(false);
    if (to) nav(to);
  };
  const slide = ONBOARDING_SLIDES[i]!;
  const Icon = ICONS[slide.icon];
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-between bg-ink px-6 py-10 text-white" role="dialog" aria-label={`Welcome to ${BRAND.name}`}>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-pitch/40 blur-3xl" />
        <div className="absolute -bottom-40 right-0 h-96 w-96 rounded-full bg-gold/25 blur-3xl" />
      </div>
      <div className="relative flex items-center gap-2">
        <LogoMark />
        <span className="font-display text-lg font-extrabold">{BRAND.wordmark}</span>
      </div>
      <div className="relative flex w-full max-w-md flex-col items-center text-center">
        <div key={slide.key} className="pitch-bg mb-8 flex aspect-[4/3] w-full items-center justify-center rounded-3xl ring-2 ring-gold/50">
          <div className="rounded-full bg-ink/40 p-8 ring-1 ring-white/20">
            <Icon className="h-20 w-20 text-gold" />
          </div>
        </div>
        <h2 className="font-display text-2xl font-extrabold">{slide.title}</h2>
        <p className="mt-2 text-white/75">{slide.body}</p>
        <div className="mt-6 flex gap-2">
          {ONBOARDING_SLIDES.map((s, n) => (
            <button key={s.key} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`} className={clsx('h-2 rounded-full transition-all', n === i ? 'w-6 bg-gold' : 'w-2 bg-white/30')} />
          ))}
        </div>
      </div>
      <div className="relative flex w-full max-w-sm flex-col gap-3">
        <button className="rounded-full bg-white py-3 font-semibold text-ink" onClick={() => close('/register')}>
          Join {BRAND.name}
        </button>
        <button className="rounded-full py-3 font-semibold text-white ring-1 ring-white/60" onClick={() => close('/login')}>
          Sign in
        </button>
        <button className="py-2 text-sm text-white/70" onClick={() => close()}>
          Come back later
        </button>
      </div>
    </div>
  );
}
