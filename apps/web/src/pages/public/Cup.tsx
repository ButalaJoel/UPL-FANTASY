/** A knockout cup: my run, the bracket to the final, and every tie round by round. */
import { CUP_RULES, cupBracket, cupRun, cupStatusLabel, useCup, type CupRound, type CupSide, type CupTieView } from '@kiwanja/client';
import clsx from 'clsx';
import { ChevronLeft, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorBox, Loading, Tabs } from '../../components/ui';

const PAGE = 24;

function Side({ s, small }: { s: CupSide; small?: boolean }) {
  const body = (
    <>
      <span className="w-5 shrink-0 text-right text-[11px] tabular-nums text-ink/40">{s.seed ?? ''}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{s.name}</span>
        {!small && s.manager && <span className="block truncate text-xs font-normal text-ink/50">{s.manager}</span>}
      </span>
      <span className="font-display font-bold tabular-nums">{s.score ?? ''}</span>
    </>
  );
  const cls = clsx('flex items-center gap-2 px-2.5', small ? 'h-8 text-[13px]' : 'min-h-[44px] py-1.5', s.mine && 'bg-gold-50', s.outcome === 'won' && 'font-bold', s.outcome === 'lost' && 'text-ink/40', !s.teamId && 'text-ink/40');
  return s.teamId ? (
    <Link to={`/teams/${s.teamId}`} className={clsx(cls, 'hover:text-pitch')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Tie({ t, small }: { t: CupTieView; small?: boolean }) {
  return (
    <div className={clsx('overflow-hidden rounded-xl border bg-white', t.mine ? 'border-gold' : 'border-ink/10', !t.drawn && 'border-dashed')}>
      <Side s={t.sides[0]} small={small} />
      <div className="border-t border-ink/5" />
      <Side s={t.sides[1]} small={small} />
    </div>
  );
}

/** The last sixteen onwards: earlier rounds are too tall for one picture. */
function Bracket({ rounds }: { rounds: CupRound[] }) {
  const shown = rounds.filter((r) => r.ties.length <= 8);
  return (
    <div className="card overflow-x-auto p-4">
      <div className="flex min-w-max gap-5">
        {shown.map((r) => (
          <div key={r.round} className="flex w-52 flex-col">
            <div className="mb-3">
              <div className="font-display font-bold">{r.name}</div>
              <div className="text-xs text-ink/50">Gameweek {r.gameweekNumber}</div>
            </div>
            <div className="flex flex-1 flex-col justify-around gap-3">
              {r.ties.map((t) => (
                <Tie key={t.key} t={t} small />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function RoundTies({ r }: { r: CupRound }) {
  const [limit, setLimit] = useState(PAGE);
  const ties = [...r.ties].sort((a, b) => Number(b.mine) - Number(a.mine));
  return (
    <div>
      <p className="mb-3 text-sm text-ink/60">
        Gameweek {r.gameweekNumber}
        {r.ties.some((t) => t.live) ? ' · live scores' : r.drawn ? '' : ' · drawn when the round before is decided'}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {ties.slice(0, limit).map((t) => (
          <Tie key={t.key} t={t} />
        ))}
      </div>
      {ties.length > limit && (
        <button className="btn-ghost mt-4 w-full" onClick={() => setLimit(limit + PAGE * 2)}>
          Show more ties
        </button>
      )}
    </div>
  );
}

export function CupPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useCup(id);
  const [tab, setTab] = useState<string | null>(null);
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  const rounds = cupBracket(data);
  const run = cupRun(data, rounds);
  const latest = [...rounds].reverse().find((r) => r.drawn);
  const value = tab ?? (latest && latest.ties.length > 8 ? String(latest.round) : 'bracket');
  const round = rounds.find((r) => String(r.round) === value);
  const winner = data.cup.winnerTeamId ? data.teams[data.cup.winnerTeamId] : null;
  return (
    <div>
      <section className="relative mb-5 overflow-hidden rounded-3xl bg-ink p-5 text-white shadow-card sm:p-6">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gold" aria-hidden />
        <Link to="/leagues" className="mb-2 inline-flex items-center gap-1 text-sm text-white/70 hover:text-white">
          <ChevronLeft className="h-4 w-4" /> Leagues &amp; cups
        </Link>
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-gold">
            <Trophy />
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">{data.cup.name}</h1>
            <p className="text-sm text-white/60">
              {data.cup.league?.name ?? 'All teams'} · {Object.keys(data.teams).length} teams · {cupStatusLabel(data.cup)}
            </p>
          </div>
        </div>
        {winner && (
          <div className="mt-4 rounded-2xl bg-gold p-3 font-display text-lg font-bold text-ink">
            Winner: {winner.name} <span className="font-sans text-sm font-normal">({winner.user.displayName})</span>
          </div>
        )}
      </section>

      {run && (
        <section className="card mb-5 grid items-center gap-4 p-4 sm:grid-cols-2">
          <div>
            <h2 className="font-display text-lg font-bold">{run.title}</h2>
            <p className="text-sm text-ink/60">{run.detail}</p>
          </div>
          {run.tie && <Tie t={run.tie} />}
        </section>
      )}

      <div className="mb-4 overflow-x-auto">
        <Tabs value={value} onChange={setTab} options={[{ value: 'bracket', label: 'Bracket' }, ...rounds.map((r) => ({ value: String(r.round), label: r.name }))]} />
      </div>
      {round ? <RoundTies key={round.round} r={round} /> : <Bracket rounds={rounds} />}

      <section className="card mt-5 p-4">
        <h2 className="mb-2 font-display text-lg font-bold">How the cup works</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink/70">
          {CUP_RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
