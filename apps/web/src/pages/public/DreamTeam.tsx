/** Dream Team history: the best eleven of each gameweek and of the season, and who is picked most often. */
import { dreamWeek, playerShortName, useDreamTeams } from '@kiwanja/client';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClubCrest } from '../../components/brand';
import { DreamEleven } from '../../components/DreamEleven';
import { Empty, ErrorBox, Loading, PageHeader, Tabs } from '../../components/ui';

export function DreamTeamPage() {
  const { data, isLoading, error } = useDreamTeams();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<'week' | 'season'>('week');
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  const { week, previous, next } = dreamWeek(data.weeks, Number(params.get('gw')) || null);
  const open = (gw: number) => {
    setView('week');
    setParams({ gw: String(gw) }, { replace: true });
  };
  const xi = view === 'week' ? week : data.overall;
  if (!week || !xi)
    return (
      <div>
        <PageHeader title="Dream Team" />
        <div className="card p-5">
          <Empty title="No Dream Team yet">The best eleven appears once the first fantasy gameweek has points.</Empty>
        </div>
      </div>
    );
  const arrow = 'flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-card disabled:opacity-30';
  return (
    <div>
      <PageHeader title="Dream Team" subtitle={`The highest-scoring eleven in a legal formation · ${data.season.name}`} />
      <div className="mb-4">
        <Tabs value={view} onChange={(v) => setView(v as 'week' | 'season')} options={[{ value: 'week', label: 'By gameweek' }, { value: 'season', label: 'Season' }]} />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            {view === 'week' && (
              <button className={arrow} disabled={previous == null} onClick={() => open(previous!)} aria-label="Previous gameweek">
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <div className={clsx('flex-1', view === 'week' && 'text-center')}>
              <h2 className="font-display text-xl font-bold">{view === 'week' ? week.name : 'Season so far'}</h2>
              <p className="text-sm text-ink/60">
                {xi.formation} · {xi.total} points{view === 'week' && week.status !== 'LOCKED' ? ' · not final yet' : ''}
              </p>
            </div>
            {view === 'week' && (
              <button className={arrow} disabled={next == null} onClick={() => open(next!)} aria-label="Next gameweek">
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
          <DreamEleven xi={xi} starLabel={view === 'week' ? 'Star of the week' : 'Top scorer of the season'} />
        </section>
        <div className="space-y-5">
          <section className="card p-4">
            <h2 className="font-display text-lg font-bold">Every gameweek</h2>
            <ul className="mt-2 max-h-[26rem] divide-y divide-ink/5 overflow-y-auto">
              {[...data.weeks].reverse().map((w) => (
                <li key={w.number}>
                  <button onClick={() => open(w.number)} className={clsx('flex min-h-[44px] w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-pitch-50/50', view === 'week' && w.number === week.number && 'bg-pitch-50')}>
                    <span className="w-12 font-display font-bold">GW{w.number}</span>
                    <Star className="h-4 w-4 shrink-0 fill-gold text-gold" />
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {playerShortName(w.star.player)} <span className="text-ink/50">{w.star.points}</span>
                    </span>
                    <span className="text-sm font-bold tabular-nums">{w.total} pts</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <section className="card p-4">
            <h2 className="font-display text-lg font-bold">Most Dream Team places</h2>
            <ul className="mt-2 divide-y divide-ink/5">
              {data.appearances.map((a) => (
                <li key={a.player.id}>
                  <Link to={`/players/${a.player.id}`} className="flex min-h-[44px] items-center gap-3 hover:text-pitch">
                    <ClubCrest club={a.player.club} size={24} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                      {a.player.firstName} {a.player.lastName}
                    </span>
                    <span className="text-xs text-ink/50">{a.points} pts</span>
                    <span className="w-8 text-right font-display font-bold tabular-nums">{a.times}×</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
