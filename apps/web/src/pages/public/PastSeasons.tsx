/** Past seasons: my record, and the champions, cup winners and Dream Team of each finished season. */
import { noPastSeasons, useAuth, usePastSeasons, type PastSeason } from '@kiwanja/client';
import clsx from 'clsx';
import { Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from '../../components/brand';
import { DreamEleven } from '../../components/DreamEleven';
import { Empty, ErrorBox, Loading, PageHeader } from '../../components/ui';

function Season({ s }: { s: PastSeason }) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="font-display text-xl font-bold">{s.name}</h2>
      <p className="mb-3 text-sm text-ink/50">{s.managers.toLocaleString()} managers</p>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div>
          <ul className="divide-y divide-ink/5">
            {s.podium.map((p) => (
              <li key={p.teamName + p.manager.displayName} className="flex items-center gap-3 py-2.5">
                <span className={clsx('w-6 text-center font-display text-lg font-extrabold', p.rank === 1 ? 'text-gold' : 'text-ink/40')}>{p.rank}</span>
                <Avatar name={p.manager.displayName} color={p.manager.avatarColor} url={p.manager.avatarUrl} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.teamName}</span>
                  <span className="block truncate text-xs text-ink/50">
                    {p.manager.displayName}
                    {p.rank === 1 ? ' · champion' : ''}
                  </span>
                </span>
                <span className="font-display font-bold tabular-nums">{p.points.toLocaleString()} pts</span>
              </li>
            ))}
          </ul>
          {s.cups.map((c) => (
            <Link key={c.id} to={`/cups/${c.id}`} className="mt-3 flex items-center gap-3 rounded-2xl bg-gold-50 p-3 hover:text-pitch">
              <Trophy className="h-5 w-5 text-gold" />
              <span className="min-w-0 flex-1 text-sm">
                <b>{c.teamName}</b> won the {c.name}
                <span className="block text-xs text-ink/50">{c.manager}</span>
              </span>
            </Link>
          ))}
        </div>
        {s.dreamTeam && (
          <div>
            <h3 className="mb-2 font-display font-bold">Dream Team · {s.dreamTeam.total} points</h3>
            <DreamEleven xi={s.dreamTeam} starLabel="Top scorer of the season" />
          </div>
        )}
      </div>
    </section>
  );
}

export function PastSeasonsPage() {
  const { user } = useAuth();
  const { data, isLoading, error } = usePastSeasons();
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  return (
    <div className="space-y-5">
      <PageHeader title="Past seasons" subtitle="Champions, cup winners and your own record" />
      <section className="card overflow-x-auto p-4">
        <h2 className="mb-2 font-display text-lg font-bold">Your seasons</h2>
        {data.mine.length ? (
          <table className="table">
            <thead>
              <tr>
                <th>Season</th>
                <th>Team</th>
                <th className="text-right">Points</th>
                <th className="text-right">Overall rank</th>
              </tr>
            </thead>
            <tbody>
              {data.mine.map((m) => (
                <tr key={m.seasonId}>
                  <td className="font-semibold">
                    {m.season}
                    {!m.finished && <span className="ml-2 rounded-full bg-gold-50 px-2 py-0.5 text-[11px] font-bold text-gold-600">In progress</span>}
                  </td>
                  <td>{m.teamName}</td>
                  <td className="text-right font-bold tabular-nums">{m.points.toLocaleString()}</td>
                  <td className="text-right tabular-nums">
                    {m.rank.toLocaleString()} <span className="text-ink/50">of {m.managers.toLocaleString()}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-ink/60">
            {user ? (
              <>
                <Link to="/create-team" className="font-semibold text-pitch">Pick your squad</Link> to start your record.
              </>
            ) : (
              <>
                <Link to="/login" className="font-semibold text-pitch">Sign in</Link> to see your record.
              </>
            )}
          </p>
        )}
      </section>
      {data.seasons.length ? (
        data.seasons.map((s) => <Season key={s.id} s={s} />)
      ) : (
        <div className="card p-5">
          <Empty icon={<Trophy className="h-8 w-8" />} title="No finished seasons yet">
            {noPastSeasons(data.current)}
          </Empty>
        </div>
      )}
    </div>
  );
}
