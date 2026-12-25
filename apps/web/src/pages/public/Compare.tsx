import { comparePath, comparePlayers, recentMatches, useFantasyHub, usePlayer, type CompareRow, type PlayerResponse } from '@kiwanja/client';
import clsx from 'clsx';
import { ArrowLeftRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AvailabilityFlag } from '../../components/Availability';
import { ClubCrest, Shirt } from '../../components/brand';
import { FixturePills } from '../../components/myTeam';
import { PlayerMarket } from '../../components/PlayerMarket';
import { Empty, ErrorBox, Loading, Modal, PageHeader, PosChip } from '../../components/ui';

type SideKey = 'a' | 'b';

/** Two players side by side. The players are in the address (?a=…&b=…), so a comparison can be shared. */
export function ComparePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const ids = { a: params.get('a') ?? undefined, b: params.get('b') ?? undefined };
  const a = usePlayer(ids.a);
  const b = usePlayer(ids.b);
  const hub = useFantasyHub();
  const [choosing, setChoosing] = useState<SideKey | null>(null);
  const set = (side: SideKey, id: string) => {
    navigate(side === 'a' ? comparePath(id, ids.b) : comparePath(ids.a, id), { replace: true });
    setChoosing(null);
  };
  const both = a.data && b.data ? { a: a.data, b: b.data } : null;
  const result = both ? comparePlayers(both.a, both.b) : null;
  const other = choosing === 'a' ? b.data : a.data;
  const fixturesOf = (p: PlayerResponse) =>
    hub.data?.ticker.find((t) => t.club.id === p.player.clubId)?.fixtures.map((f) => ({ gameweek: f.gameweek, opponent: f.opponent?.shortName ?? '-', home: f.home, difficulty: f.difficulty }));

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Compare players"
        subtitle="Two players side by side: points, form, price, stats and next fixtures."
        actions={
          both && (
            <button className="btn-ghost" onClick={() => navigate(comparePath(ids.b, ids.a), { replace: true })}>
              <ArrowLeftRight className="h-4 w-4" /> Swap sides
            </button>
          )
        }
      />
      <ErrorBox error={a.error ?? b.error} />
      <div className="grid grid-cols-2 gap-3">
        {(['a', 'b'] as const).map((side) => (
          <PlayerPanel key={side} data={side === 'a' ? a.data : b.data} loading={(side === 'a' ? a : b).isLoading} onChange={() => setChoosing(side)} />
        ))}
      </div>

      {both && result ? (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-center text-white">
            <span className="font-display text-3xl font-bold tabular-nums">{result.lead.a}</span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-gold">Stats led</span>
            <span className="font-display text-3xl font-bold tabular-nums">{result.lead.b}</span>
          </div>
          {result.sections.map((s) => (
            <section key={s.title} className="card overflow-hidden">
              <div className="px-4 pb-2 pt-4 text-center">
                <h2 className="font-display font-bold">{s.title}</h2>
                {s.note && <p className="text-xs text-ink/50">{s.note}</p>}
              </div>
              {s.rows.map((r) => (
                <Row key={r.key} row={r} />
              ))}
            </section>
          ))}
          <section className="card p-4">
            <h2 className="mb-3 text-center font-display font-bold">Next fixtures</h2>
            <div className="grid grid-cols-2 gap-3">
              {[both.a, both.b].map((p, i) => (
                <div key={i} className={clsx('flex flex-wrap', i === 1 && 'justify-end')}>
                  <FixturePills fixtures={fixturesOf(p)} max={4} size="md" />
                </div>
              ))}
            </div>
          </section>
          <section className="card p-4">
            <h2 className="mb-3 text-center font-display font-bold">Last matches</h2>
            <div className="grid grid-cols-2 gap-6">
              {[both.a, both.b].map((p, i) => (
                <div key={i} className="space-y-1.5 text-sm">
                  {recentMatches(p).map((m) => (
                    <Link key={m.fixtureId} to={`/match/${m.fixtureId}`} className={clsx('flex items-center justify-between gap-2 hover:text-pitch', !m.played && 'opacity-50')}>
                      <span className="truncate">
                        <span className="mr-2 text-xs text-ink/50">GW{m.gameweek}</span>
                        {m.opponent}
                      </span>
                      <span className="font-bold tabular-nums">{m.points} pts</span>
                    </Link>
                  ))}
                  {!p.history.length && <p className="text-center text-xs text-ink/50">No tracked matches yet.</p>}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        !a.isLoading && !b.isLoading && <Empty title={ids.a || ids.b ? 'Choose one more player' : 'Choose two players'}>Tap a card above to pick from every UPL player.</Empty>
      )}

      <Modal open={!!choosing} onClose={() => setChoosing(null)} title="Choose a player" wide>
        {choosing && (
          <PlayerMarket
            compact
            initial={{ position: other?.player.position }}
            action={(p) => (
              <button className="w-20 rounded-lg bg-pitch px-2 py-1.5 text-xs font-semibold text-white hover:bg-pitch-600 disabled:bg-ink/5 disabled:text-ink/40" disabled={p.id === ids.a || p.id === ids.b} onClick={() => set(choosing, p.id)}>
                {p.id === ids.a || p.id === ids.b ? 'Chosen' : 'Choose'}
              </button>
            )}
          />
        )}
      </Modal>
    </div>
  );
}

function PlayerPanel({ data, loading, onChange }: { data?: PlayerResponse; loading: boolean; onChange: () => void }) {
  if (loading) return <div className="card"><Loading /></div>;
  if (!data)
    return (
      <button onClick={onChange} className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/20 text-ink/60 transition hover:border-pitch hover:text-pitch">
        <Plus className="h-8 w-8" />
        <span className="font-semibold">Choose a player</span>
      </button>
    );
  const p = data.player;
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl p-4 text-center text-white shadow-card" style={{ background: `linear-gradient(160deg, ${p.club.primaryColor}, #0A1F3C 65%)` }}>
      <Shirt primary={p.club.primaryColor} secondary={p.club.secondaryColor} gk={p.position === 'GK'} size={64} />
      <Link to={`/players/${p.id}`} className="font-display text-base font-bold leading-tight hover:underline sm:text-lg">
        {p.firstName} {p.lastName}
      </Link>
      <span className="flex items-center gap-1.5 text-xs text-white/75">
        <ClubCrest club={p.club} size={18} /> {p.club.shortName} <PosChip pos={p.position} /> <AvailabilityFlag player={p} />
      </span>
      <button onClick={onChange} className="mt-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold hover:bg-white/25">
        Change
      </button>
    </div>
  );
}

function Row({ row: r }: { row: CompareRow }) {
  const cell = (side: SideKey) => (
    <span className={clsx('inline-block min-w-14 rounded-lg px-2.5 py-1 text-center font-display text-base font-bold tabular-nums', r.better === side ? 'bg-win-50 text-win-700' : 'text-ink/70')}>
      {r[side]}
      {r.better === side && <span className="sr-only"> (better)</span>}
    </span>
  );
  return (
    <div className="grid grid-cols-[1fr_minmax(110px,auto)_1fr] items-center border-t border-ink/5 px-4 py-2 text-sm">
      <span>{cell('a')}</span>
      <span className="text-center text-ink/60">{r.label}</span>
      <span className="text-right">{cell('b')}</span>
    </div>
  );
}
