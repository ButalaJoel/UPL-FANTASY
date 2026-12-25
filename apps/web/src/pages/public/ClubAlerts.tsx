import { useAuth, useClubAlerts, useClubs } from '@kiwanja/client';
import { CLUB_ALERTS } from '@kiwanja/core';
import clsx from 'clsx';
import { Link } from 'react-router-dom';
import { ClubCrest } from '../../components/brand';
import { FollowButton } from '../../components/season';
import { ErrorBox, PageHeader } from '../../components/ui';

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: () => void; label: string; hint: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onChange} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-ink/5">
      <span className="flex-1">
        <span className="block font-semibold">{label}</span>
        <span className="block text-xs text-ink/60">{hint}</span>
      </span>
      <span className={clsx('relative h-7 w-12 shrink-0 rounded-full transition-colors', on ? 'bg-pitch' : 'bg-ink/20')}>
        <span className={clsx('absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform', on && 'translate-x-5')} />
      </span>
    </button>
  );
}

/** Choose which clubs to follow and which alerts to get for them. */
export function ClubAlertsPage() {
  const { user } = useAuth();
  const clubs = useClubs();
  const alerts = useClubAlerts();
  const followed = new Set(user?.followedClubIds ?? []);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Club alerts" subtitle={followed.size ? `You follow ${followed.size} ${followed.size === 1 ? 'club' : 'clubs'}. Alerts pop up while the app is open and wait in Notifications.` : 'Follow a club to get its goals, results and news.'} actions={<Link to="/notifications" className="btn-ghost">Notifications</Link>} />
      <ErrorBox error={alerts.error} />
      <div className="grid gap-5 md:grid-cols-2">
        <section className="card self-start overflow-hidden">
          <h2 className="px-4 pb-1 pt-4 font-display text-lg font-bold">Alert me about</h2>
          <div className="divide-y divide-ink/5">
            {CLUB_ALERTS.map((a) => (
              <Switch key={a.key} on={alerts.on.includes(a.key)} onChange={() => alerts.toggle(a.key)} label={a.label} hint={a.hint} />
            ))}
          </div>
        </section>
        <section className="card overflow-hidden">
          <h2 className="px-4 pb-1 pt-4 font-display text-lg font-bold">Clubs</h2>
          <ul className="divide-y divide-ink/5">
            {clubs.data?.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-2.5">
                <ClubCrest club={c} size={30} />
                <Link to={`/clubs/${c.id}`} className="min-w-0 flex-1 truncate font-semibold hover:text-pitch">{c.name}</Link>
                <FollowButton kind="club" id={c.id} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
