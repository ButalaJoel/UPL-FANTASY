import { COMPETITIONS, useFollow, type Competition, type FormResult, type TableRow } from '@kiwanja/client';
import clsx from 'clsx';
import { Heart } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClubCrest, LogoMark } from './brand';

const FORM_STYLE: Record<FormResult, string> = { W: 'bg-win text-white', D: 'bg-ink/15 text-ink', L: 'bg-clay text-white' };

export function FormPills({ form, size = 'sm' }: { form: FormResult[]; size?: 'sm' | 'md' }) {
  if (!form.length) return <span className="text-xs text-ink/40">-</span>;
  return (
    <span className="inline-flex gap-1">
      {form.map((r, i) => (
        <span key={i} title={r === 'W' ? 'Win' : r === 'D' ? 'Draw' : 'Loss'} className={clsx('inline-flex items-center justify-center rounded-md font-bold', FORM_STYLE[r], size === 'sm' ? 'h-5 w-5 text-[10px]' : 'h-7 w-7 text-xs')}>
          {r}
        </span>
      ))}
    </span>
  );
}

/**
 * UPL league table. `compact` shows P, GD and Pts only; `around` shows only the rows near one club,
 * like the mini table on a club page. Pass `size` (clubs in the league) when `rows` is only part of the table.
 */
export function LeagueTable({ rows, highlight, compact, around, size = rows.length }: { rows: TableRow[]; highlight?: string; compact?: boolean; around?: string; size?: number }) {
  let shown = rows;
  if (around) {
    const i = rows.findIndex((r) => r.clubId === around);
    const from = Math.max(0, Math.min(i - 1, rows.length - 3));
    shown = rows.slice(from, from + 3);
  }
  const zone = (pos: number) => (pos === 1 ? 'border-l-gold' : pos > size - 3 ? 'border-l-clay' : 'border-l-transparent');
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[11px] uppercase tracking-wide text-ink/50">
            <th className="w-10 py-2 pl-3 text-left">Pos</th>
            <th className="py-2 text-left">Club</th>
            <th className="w-8 text-center">P</th>
            {!compact && (
              <>
                <th className="w-8 text-center">W</th>
                <th className="w-8 text-center">D</th>
                <th className="w-8 text-center">L</th>
                <th className="hidden w-10 text-center sm:table-cell">GF</th>
                <th className="hidden w-10 text-center sm:table-cell">GA</th>
              </>
            )}
            <th className="w-10 text-center">GD</th>
            <th className="w-10 text-center">Pts</th>
            {!compact && <th className="hidden w-36 pr-3 text-left md:table-cell">Form</th>}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.clubId} className={clsx('border-t border-ink/5', r.clubId === highlight && 'bg-gold-50')}>
              <td className={clsx('border-l-4 py-2 pl-2 font-display font-bold tabular-nums', zone(r.position))}>{r.position}</td>
              <td className="py-1.5">
                <Link to={`/clubs/${r.clubId}`} className="flex items-center gap-2 font-semibold hover:text-pitch">
                  <ClubCrest club={r.club} size={24} />
                  <span className="truncate">{r.club.name}</span>
                </Link>
              </td>
              <td className="text-center tabular-nums">{r.played}</td>
              {!compact && (
                <>
                  <td className="text-center tabular-nums">{r.won}</td>
                  <td className="text-center tabular-nums">{r.drawn}</td>
                  <td className="text-center tabular-nums">{r.lost}</td>
                  <td className="hidden text-center tabular-nums sm:table-cell">{r.goalsFor}</td>
                  <td className="hidden text-center tabular-nums sm:table-cell">{r.goalsAgainst}</td>
                </>
              )}
              <td className="text-center tabular-nums">{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
              <td className="text-center font-display font-bold tabular-nums">{r.points}</td>
              {!compact && (
                <td className="hidden pr-3 md:table-cell">
                  <FormPills form={r.form} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FollowButton({ kind, id, light, className }: { kind: 'club' | 'player'; id: string; light?: boolean; className?: string }) {
  const f = useFollow(kind, id);
  const nav = useNavigate();
  return (
    <button
      onClick={() => (f.needsLogin ? nav(`/login?next=${encodeURIComponent(location.pathname)}`) : f.toggle())}
      disabled={f.pending}
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold transition',
        f.following ? (light ? 'bg-white text-ink' : 'bg-ink text-white') : light ? 'bg-white/15 text-white ring-1 ring-white/40 hover:bg-white/25' : 'bg-ink/5 text-ink hover:bg-ink/10',
        className,
      )}
    >
      <Heart className={clsx('h-4 w-4', f.following && 'fill-clay text-clay')} />
      {f.following ? 'Following' : 'Follow'}
    </button>
  );
}

/**
 * Competition picker on the Season pages. The UPL is live; the other Ugandan competitions are listed
 * so fans see what is coming, and switch on as we start collecting their data.
 */
export function CompetitionBar() {
  const [soon, setSoon] = useState<Competition | null>(null);
  return (
    <div className="mx-auto max-w-6xl px-4 pb-3">
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
        {COMPETITIONS.map((c) => (
          <button
            key={c.id}
            onClick={() => setSoon(c.live ? null : soon?.id === c.id ? null : c)}
            className={clsx('flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-xs font-bold ring-1 transition', c.live ? 'bg-ink text-white ring-ink' : soon?.id === c.id ? 'bg-gold-50 text-ink ring-gold' : 'bg-white text-ink/60 ring-ink/10 hover:ring-ink/30')}
            aria-pressed={c.live}
          >
            {c.logo === 'league' ? <LogoMark className="h-5 w-5" /> : c.logo === 'big-league' ? <img src="/brand/big-league.png" alt="" className="h-5 w-5 object-contain" /> : <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink/10 text-[9px] font-extrabold text-ink/60">{c.short.slice(0, 2).toUpperCase()}</span>}
            {c.short}
            {!c.live && <span className="rounded-full bg-ink/5 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-ink/50">Soon</span>}
          </button>
        ))}
      </div>
      {soon && (
        <p className="mt-2 rounded-xl bg-gold-50 px-3 py-2 text-xs text-ink/70 ring-1 ring-gold/40">
          <b>{soon.name}</b> ({soon.tier.toLowerCase()}) is coming. We are adding Uganda&apos;s other competitions one by one as we start collecting their fixtures, results and stats.
        </p>
      )}
    </div>
  );
}
