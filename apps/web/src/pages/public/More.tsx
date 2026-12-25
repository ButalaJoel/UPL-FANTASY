import { BRAND } from '@kiwanja/client';
import { useQuery } from '@tanstack/react-query';
import { Bell, BellRing, ChevronRight, Cookie, Database, FileText, History, LockKeyhole, LogIn, LogOut, Settings, Shield, UserPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Logo } from '../../components/brand';
import { useAuth } from '../../hooks/auth';
import { api } from '../../lib/api';

function Item({ to, icon, label, hint, badge, onClick }: { to?: string; icon: ReactNode; label: string; hint?: string; badge?: number; onClick?: () => void }) {
  const body = (
    <>
      <span className="text-pitch">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block truncate text-xs text-ink/50">{hint}</span>}
      </span>
      {!!badge && <span className="rounded-full bg-clay px-2 py-0.5 text-[11px] font-bold text-white">{badge}</span>}
      <ChevronRight className="h-4 w-4 text-ink/30" />
    </>
  );
  const cls = 'flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-ink/5';
  return to ? <Link to={to} className={cls}>{body}</Link> : <button onClick={onClick} className={cls}>{body}</button>;
}

/** More: your account, notifications, settings and information about the app. */
export function MorePage() {
  const { user, signOut } = useAuth();
  const notes = useQuery({ queryKey: ['notifications'], queryFn: () => api<{ unread: number }>('/notifications'), enabled: !!user });
  return (
    <div className="mx-auto max-w-xl space-y-5">
      {user ? (
        <Link to="/profile" className="card flex items-center gap-4 p-4">
          <Avatar name={user.displayName} color={user.avatarColor} url={user.avatarUrl} size={52} />
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg font-bold">{user.displayName}</span>
            <span className="block truncate text-sm text-ink/50">{user.email}</span>
          </span>
          <ChevronRight className="h-5 w-5 text-ink/30" />
        </Link>
      ) : (
        <div className="league-bg space-y-3 rounded-3xl p-5 text-white">
          <Logo sub={BRAND.league} light />
          <p className="text-sm text-white/80">Sign in to pick a fantasy team, follow your club and get alerts when your players score.</p>
          <div className="flex gap-2">
            <Link to="/login" className="btn-gold"><LogIn className="h-4 w-4" /> Sign in</Link>
            <Link to="/register" className="btn bg-white/10 text-white hover:bg-white/20"><UserPlus className="h-4 w-4" /> Create account</Link>
          </div>
        </div>
      )}
      <section className="card divide-y divide-ink/5 overflow-hidden">
        {user && <Item to="/notifications" icon={<Bell className="h-5 w-5" />} label="Notifications" badge={notes.data?.unread} />}
        {user && <Item to="/alerts" icon={<BellRing className="h-5 w-5" />} label="Club alerts" hint="Goals, results and news from clubs you follow" />}
        {user && <Item to="/profile" icon={<Settings className="h-5 w-5" />} label="Profile & settings" hint="Name, favourite club, alerts, password" />}
        {user && <Item to="/profile" icon={<History className="h-5 w-5" />} label="Season history" hint="Your points every gameweek" />}
        {user?.canAccessOps && <Item to="/ops" icon={<Shield className="h-5 w-5" />} label="Data Ops" hint="Match data collection for analysts" />}
        <Item to="/data" icon={<Database className="h-5 w-5" />} label="How our data is collected" hint="From the stadium to your phone" />
        {user && <Item onClick={signOut} icon={<LogOut className="h-5 w-5" />} label="Sign out" />}
      </section>
      <section className="card divide-y divide-ink/5 overflow-hidden">
        <Item to="/privacy-settings" icon={<LockKeyhole className="h-5 w-5" />} label="Privacy settings" hint="Cookies, download or delete your data" />
        <Item to="/privacy" icon={<FileText className="h-5 w-5" />} label="Privacy Policy" />
        <Item to="/cookies" icon={<Cookie className="h-5 w-5" />} label="Cookie Policy" />
      </section>
      <p className="px-2 text-center text-xs text-ink/40">{BRAND.name}: {BRAND.disclaimer}</p>
    </div>
  );
}
