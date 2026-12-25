import { BRAND } from '@kiwanja/client';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarDays,
  CircleDot,
  ClipboardCheck,
  Database,
  Home,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MoreHorizontal,
  Newspaper,
  Radio,
  Search,
  Settings,
  Shield,
  Shirt as ShirtIcon,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/auth';
import { useLiveUpdates } from '../hooks/live';
import { api } from '../lib/api';
import { Avatar, Logo, LogoMark } from './brand';
import { Intro } from './Intro';
import { CompetitionBar } from './season';
import { Onboarding } from './Onboarding';

type Section = { key: string; to: string; label: string; icon?: typeof Home; league?: boolean; match: (path: string) => boolean; subs?: { to: string; label: string }[] };
const starts = (path: string, ...prefixes: string[]) => prefixes.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * Five sections, like the big league apps: fewer choices at the bottom of the screen,
 * with each section's pages one tap away in the strip under the header.
 */
export const SECTIONS: Section[] = [
  { key: 'news', to: '/', label: 'News', icon: Newspaper, match: (p) => p === '/' || starts(p, '/news') },
  {
    key: 'fantasy',
    to: '/fantasy',
    label: 'Fantasy',
    icon: ShirtIcon,
    match: (p) => starts(p, '/fantasy', '/my-team', '/transfers', '/leagues', '/cups', '/teams', '/create-team', '/rules', '/set-pieces', '/prizes', '/compare', '/dream-team', '/seasons') || p === '/players',
    subs: [
      { to: '/fantasy', label: 'Home' },
      { to: '/my-team', label: 'My Team' },
      { to: '/transfers', label: 'Transfers' },
      { to: '/leagues', label: 'Leagues' },
      { to: '/players', label: 'Player prices' },
      { to: '/compare', label: 'Compare' },
      { to: '/dream-team', label: 'Dream Team' },
      { to: '/set-pieces', label: 'Set pieces' },
      { to: '/prizes', label: 'Prizes' },
      { to: '/seasons', label: 'Past seasons' },
      { to: '/rules', label: 'Help & rules' },
    ],
  },
  {
    key: 'season',
    to: '/fixtures',
    label: 'Season',
    league: true,
    match: (p) => starts(p, '/fixtures', '/table', '/stats', '/match', '/team-of-the-week'),
    subs: [
      { to: '/fixtures', label: 'Fixtures' },
      { to: '/table', label: 'Table' },
      { to: '/stats', label: 'Stats' },
    ],
  },
  { key: 'explore', to: '/explore', label: 'Explore', icon: Search, match: (p) => starts(p, '/explore', '/clubs', '/data') || p.startsWith('/players/') },
  { key: 'more', to: '/more', label: 'More', icon: MoreHorizontal, match: (p) => starts(p, '/more', '/profile', '/notifications', '/alerts', '/login', '/register', '/forgot-password', '/reset-password') },
];

function SectionIcon({ s, active }: { s: Section; active: boolean }) {
  if (s.league) return <LogoMark className={clsx('h-7 w-7 transition', !active && 'opacity-50 grayscale')} />;
  const Icon = s.icon!;
  return <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 1.8} />;
}

/** The strip under the header: the pages inside the current section (and the competition picker on Season). */
function SubNav() {
  const { pathname } = useLocation();
  const section = SECTIONS.find((s) => s.match(pathname));
  if (!section?.subs || !section.subs.some((t) => t.to === pathname)) return null;
  return (
    <div className="border-b border-ink/10 bg-white">
      <div className="scrollbar-none mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
        {section.subs.map((t) => (
          <NavLink key={t.to} to={t.to} end className={({ isActive }) => clsx('shrink-0 border-b-[3px] px-3 py-3 text-sm font-bold transition', isActive ? 'border-pitch text-ink' : 'border-transparent text-ink/50 hover:text-ink')}>
            {t.label}
          </NavLink>
        ))}
      </div>
      {section.key === 'season' && <CompetitionBar />}
    </div>
  );
}

function Toasts() {
  const { toasts, dismiss } = useLiveUpdates();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex flex-col items-center gap-2 px-4 md:items-end md:pr-6">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto w-full max-w-sm rounded-2xl bg-ink p-4 text-white shadow-2xl ring-1 ring-gold/40">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-display text-sm font-bold text-gold">{t.title}</div>
              {t.body && <div className="mt-0.5 text-xs text-white/70">{t.body}</div>}
              {t.link && (
                <Link to={t.link} className="mt-1 inline-block text-xs font-semibold text-pitch-100 underline" onClick={() => dismiss(t.id)}>
                  Open
                </Link>
              )}
            </div>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <X className="h-4 w-4 text-white/60" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function NotificationBell() {
  const { user } = useAuth();
  const { data } = useQuery({ queryKey: ['notifications'], queryFn: () => api<{ unread: number }>('/notifications'), enabled: !!user, refetchInterval: 60_000 });
  if (!user) return null;
  return (
    <Link to="/notifications" className="relative rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Notifications">
      <Bell className="h-5 w-5" />
      {!!data?.unread && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-clay px-1 text-[10px] font-bold text-white">{data.unread > 9 ? '9+' : data.unread}</span>}
    </Link>
  );
}

export function PublicLayout() {
  const { user, signOut } = useAuth();
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-40 bg-ink/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/">
            <Logo sub={BRAND.league} light />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {SECTIONS.map((n) => {
              const active = n.match(pathname);
              return (
                <Link key={n.key} to={n.to} className={clsx('flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition', active ? 'bg-white/10 text-gold' : 'text-white/70 hover:text-white')}>
                  {n.league && <LogoMark className="h-5 w-5 rounded" />}
                  {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-1">
            <NotificationBell />
            {user?.canAccessOps && (
              <Link to="/ops" className="hidden rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-ink sm:inline-flex" title="Data operations platform">
                Data Ops
              </Link>
            )}
            {user ? (
              <button onClick={signOut} className="rounded-full p-2 text-white/70 hover:bg-white/10 hover:text-white" title="Sign out" aria-label="Sign out">
                <LogOut className="h-5 w-5" />
              </button>
            ) : (
              <Link to="/login" className="rounded-lg bg-pitch px-3 py-1.5 text-sm font-semibold text-white">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>
      <SubNav />
      <Toasts />
      <Onboarding />
      <Intro />
      <main className="mx-auto max-w-6xl px-4 py-5 md:py-8">
        <Outlet />
      </main>
      <footer className="mx-auto hidden max-w-6xl px-4 pb-8 text-xs text-ink/40 md:block">
        <nav className="mb-2 flex flex-wrap gap-x-4 gap-y-1 font-semibold">
          <Link to="/data" className="text-pitch">How our data is collected</Link>
          <Link to="/privacy" className="text-pitch">Privacy Policy</Link>
          <Link to="/cookies" className="text-pitch">Cookie Policy</Link>
          <Link to="/privacy-settings" className="text-pitch">Manage cookies &amp; privacy</Link>
        </nav>
        {BRAND.name}: {BRAND.disclaimer}
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-white/95 backdrop-blur md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="grid grid-cols-5">
          {SECTIONS.map((n) => {
            const active = n.match(pathname);
            return (
              <Link key={n.key} to={n.to} aria-current={active ? 'page' : undefined} className={clsx('flex flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-semibold', active ? 'text-ink' : 'text-ink/45')}>
                <SectionIcon s={n} active={active} />
                {n.label}
                <span className={clsx('h-0.5 w-6 rounded-full', active ? 'bg-pitch' : 'bg-transparent')} />
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

const OPS_NAV: { to: string; label: string; icon: typeof Home; end?: boolean; perm?: string }[] = [
  { to: '/ops', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/ops/live', label: 'Live Matches', icon: Radio },
  { to: '/ops/verify', label: 'Verification', icon: ClipboardCheck },
  { to: '/ops/fixtures', label: 'Fixtures', icon: CalendarDays },
  { to: '/ops/clubs', label: 'Clubs', icon: Shield },
  { to: '/ops/players', label: 'Players', icon: Users },
  { to: '/ops/statistics', label: 'Statistics', icon: BarChart3 },
  { to: '/ops/fantasy', label: 'Fantasy Management', icon: Wand2, perm: 'fantasy.manage' },
  { to: '/ops/news', label: 'News', icon: Newspaper, perm: 'news.manage' },
  { to: '/ops/statuses', label: 'Statuses', icon: CircleDot, perm: 'news.manage' },
  { to: '/ops/users', label: 'Users', icon: ListChecks, perm: 'users.manage' },
  { to: '/ops/settings', label: 'Settings', icon: Settings, perm: 'audit.view' },
];

export function OpsLayout({ children }: { children?: ReactNode }) {
  const { user, can, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const full = loc.pathname.startsWith('/ops/collect/');
  const nav = OPS_NAV.filter((n) => !n.perm || can(n.perm as never));
  const sidebar = (
    <div className="flex h-full flex-col gap-1 p-3">
      <div className="mb-4 px-2 pt-2">
        <Logo sub="Data Ops" light />
      </div>
      {nav.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)} className={({ isActive }) => clsx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition', isActive ? 'bg-pitch text-white' : 'text-white/70 hover:bg-white/5 hover:text-white')}>
          <n.icon className="h-4 w-4" />
          {n.label}
        </NavLink>
      ))}
      <div className="mt-auto space-y-2 border-t border-white/10 pt-3">
        <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-white/60 hover:text-white">
          <Activity className="h-4 w-4" /> Fantasy app
        </Link>
        {user && (
          <div className="flex items-center gap-2 px-2">
            <Avatar name={user.displayName} color={user.avatarColor} size={30} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">{user.displayName}</div>
              <div className="truncate text-[11px] text-white/50">{user.role.replace(/_/g, ' ').toLowerCase()}</div>
            </div>
            <button onClick={signOut} className="text-white/50 hover:text-white" aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
  return (
    <div className="min-h-screen bg-[#EEF1EE]">
      {!full && <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 bg-ink lg:block">{sidebar}</aside>}
      {open && (
        <div className="fixed inset-0 z-50 bg-ink/60 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-64 bg-ink" onClick={(e) => e.stopPropagation()}>
            {sidebar}
          </aside>
        </div>
      )}
      <div className={clsx(!full && 'lg:pl-60')}>
        {!full && (
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 bg-ink px-4 lg:hidden">
            <button onClick={() => setOpen(true)} className="text-white" aria-label="Menu">
              <Menu className="h-6 w-6" />
            </button>
            <Logo sub="Data Ops" light />
          </header>
        )}
        <main className={clsx(!full && 'mx-auto max-w-7xl p-4 md:p-6')}>{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}

export function DataNotice() {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-sky/10 px-3 py-2 text-xs text-sky">
      <Database className="h-4 w-4 shrink-0" /> Real 2026/27 StarTimes UPL results, squads and season stats. Live match events are logged by our own analysts.
      <Link to="/data" className="ml-auto shrink-0 font-semibold underline">How it works</Link>
    </div>
  );
}
