import { SET_PIECE_KINDS, usePrizes, useSetPieces, type SetPieceClub } from '@kiwanja/client';
import { Award, Gift, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ClubCrest } from '../../components/brand';
import { HubEmpty } from '../../components/newsHub';
import { Loading, PageHeader } from '../../components/ui';
import { date } from '../../lib/format';

/** One club's takers: penalties, free kicks and corners, first choice first. */
export function SetPieceCard({ row }: { row: SetPieceClub }) {
  const empty = !row.penalties.length && !row.freeKicks.length && !row.corners.length;
  return (
    <div className="card p-3">
      <Link to={`/clubs/${row.club.id}`} className="mb-2 flex items-center gap-2 font-display font-extrabold hover:text-pitch">
        <ClubCrest club={row.club} size={26} /> {row.club.name}
        {row.provisional && <span className="ml-auto rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold">Provisional</span>}
      </Link>
      {empty ? (
        <div className="text-sm text-ink/45">Not confirmed yet.</div>
      ) : (
        <dl className="space-y-1.5 text-sm">
          {SET_PIECE_KINDS.map((k) => (
            <div key={k.key} className="flex gap-2">
              <dt className="w-20 shrink-0 text-xs font-bold uppercase tracking-wider text-ink/45">{k.label}</dt>
              <dd className="min-w-0 flex-1">
                {row[k.key].length
                  ? row[k.key].map((p, i) => (
                      <span key={p.id}>
                        {i > 0 && <span className="text-ink/30">, </span>}
                        <Link to={`/players/${p.id}`} className={i === 0 ? 'font-bold hover:text-pitch' : 'text-ink/60 hover:text-pitch'}>
                          {p.lastName}
                        </Link>
                      </span>
                    ))
                  : <span className="text-ink/35">-</span>}
              </dd>
            </div>
          ))}
          {row.note && <div className="pt-1 text-xs text-ink/50">{row.note}</div>}
        </dl>
      )}
    </div>
  );
}

export function SetPiecesPage() {
  const { data, isLoading } = useSetPieces();
  if (isLoading) return <Loading />;
  const clubs = [...(data?.clubs ?? [])].sort((a, b) => Number(!a.penalties.length) - Number(!b.penalties.length));
  return (
    <div className="space-y-4">
      <PageHeader title="Set-piece takers" subtitle={`Who takes each club's penalties, free kicks and corners. First name listed is first choice. Provisional means picked from match reports and season stats, not yet confirmed by an analyst.${data?.updatedAt ? ` Updated ${date(data.updatedAt)}.` : ''}`} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {clubs.map((c) => (
          <SetPieceCard key={c.club.id} row={c} />
        ))}
      </div>
    </div>
  );
}

export function PrizesList({ compact }: { compact?: boolean }) {
  const { data } = usePrizes();
  if (!data) return null;
  const icons = [Award, Gift, Target];
  return (
    <div className="space-y-2">
      {data.items.slice(0, compact ? 4 : undefined).map((p, i) => {
        const Icon = icons[i % icons.length];
        return (
          <div key={p.title} className="card flex items-start gap-3 p-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-ink/45">{p.title}</span>
              <span className="block font-display font-extrabold">{p.prize}</span>
              {p.detail && !compact && <span className="block text-sm text-ink/60">{p.detail}</span>}
            </span>
          </div>
        );
      })}
      {!data.confirmed && <div className="px-1 text-xs text-ink/45">Prizes are provisional until confirmed.</div>}
    </div>
  );
}

export function PrizesPage() {
  const { data, isLoading } = usePrizes();
  if (isLoading) return <Loading />;
  return (
    <div className="max-w-2xl space-y-4">
      <PageHeader title="UPL Fantasy prizes" subtitle={data?.intro ?? undefined} />
      {data?.items.length ? <PrizesList /> : <HubEmpty>Prizes will be announced soon.</HubEmpty>}
      <Link to="/rules" className="inline-block text-sm font-semibold text-pitch">
        Read the rules
      </Link>
    </div>
  );
}
