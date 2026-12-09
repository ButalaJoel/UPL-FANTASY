import { DATA_PIPELINE, useCoverage } from '@kiwanja/client';
import { CheckCheck, Database, ShieldCheck, TabletSmartphone, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Loading, Stat } from '../../components/ui';

const ICONS = { 'tablet-portrait': TabletSmartphone, 'shield-checkmark': ShieldCheck, 'checkmark-done': CheckCheck, people: Users } as const;

/** Public explainer of how match data is collected, verified and published. */
export function DataStoryPage() {
  const { data } = useCoverage();
  return (
    <div className="space-y-6">
      <section className="league-bg rounded-3xl p-6 text-white shadow-card md:p-10">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Uganda's football data, collected in Uganda</div>
        <h1 className="mt-2 max-w-2xl font-display text-3xl font-extrabold leading-tight md:text-5xl">How our match data is collected</h1>
        <p className="mt-3 max-w-xl text-white/80">Every number in this app comes from a clear source: official UPL results and season stats, plus our own analysts logging live events at the stadium.</p>
      </section>

      {data ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat accent label="Clubs covered" value={data.clubs} hint="StarTimes UPL 2026/27" />
          <Stat label="Players" value={data.players} hint="real squads, with season stats" />
          <Stat label="Results" value={data.played} hint={`${data.scheduled} fixtures to come`} />
          <Stat label="Matches tracked live" value={data.tracked} hint={`${data.events} events, ${data.verified} verified`} />
        </div>
      ) : (
        <Loading />
      )}

      <section className="grid gap-4 md:grid-cols-4">
        {DATA_PIPELINE.map((s, i) => {
          const Icon = ICONS[s.icon];
          return (
            <div key={s.key} className="card relative p-5">
              <div className="mb-3 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-pitch-50 text-pitch">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-display text-3xl font-extrabold text-ink/10">{i + 1}</span>
              </div>
              <h2 className="font-display text-lg font-bold">{s.title}</h2>
              <p className="mt-1 text-sm text-ink/70">{s.body}</p>
            </div>
          );
        })}
      </section>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <Database className="h-5 w-5 text-pitch" /> What we record
        </h2>
        <p className="mt-1 text-sm text-ink/70">
          {data?.eventTypes ?? 'Over 20'} event types per match, including goals, assists, own goals, yellow and red cards, saves, penalties, shots and substitutions. Every event keeps who recorded it, when, and who verified it, so any number can be traced back to the match.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {data?.sources
            .filter((s) => s.kind !== 'SAMPLE')
            .map((s) => (
              <div key={s.name} className="rounded-xl bg-ink/5 p-3 text-sm">
                <div className="font-semibold">{s.name}</div>
                {s.attribution && <div className="text-xs text-ink/60">{s.attribution}</div>}
              </div>
            ))}
        </div>
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-display text-lg font-bold">See it live</h2>
          <p className="text-sm text-ink/70">Open a match centre to see events as analysts log them, or the league table built from every result.</p>
        </div>
        <div className="flex gap-2">
          <Link to="/fixtures" className="btn-primary">
            Match centre
          </Link>
          <Link to="/table" className="btn-ghost">
            League table
          </Link>
        </div>
      </section>
    </div>
  );
}
