/** Pieces shared by Pick Team, Points and Transfers on the web: chips bar, fixture pills, list view, player card. */
import { availabilityLevel, availabilityText } from '@kiwanja/core';
import { chipStatusText, chipTone, DIFFICULTY_COLORS, fixtureLabel, POSITION_LABEL, POSITIONS, type ChipState, type Player, type UpcomingFixture } from '@kiwanja/client';
import clsx from 'clsx';
import { ArrowLeftRight, Info, Layers, Repeat, Rocket, Star, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AvailabilityFlag } from './Availability';
import { ClubCrest, Shirt } from './brand';
import { PosChip } from './ui';
import { price } from '../lib/format';

export const difficultyStyle = (d: number | undefined) => (d ? { bg: DIFFICULTY_COLORS[d].bg, fg: DIFFICULTY_COLORS[d].fg } : undefined);

/** Next fixtures as small coloured pills (green = easy, red = hard). */
export function FixturePills({ fixtures, max = 3, size = 'sm' }: { fixtures?: UpcomingFixture[]; max?: number; size?: 'sm' | 'md' }) {
  if (!fixtures?.length) return <span className="text-xs text-ink/40">No fixture</span>;
  return (
    <span className="inline-flex gap-1">
      {fixtures.slice(0, max).map((f, i) => (
        <span
          key={i}
          title={`${fixtureLabel(f)} · ${DIFFICULTY_COLORS[f.difficulty].label}${f.gameweek ? ` · GW${f.gameweek}` : ''}`}
          className={clsx('rounded font-bold tabular-nums', size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs')}
          style={{ background: DIFFICULTY_COLORS[f.difficulty].bg, color: DIFFICULTY_COLORS[f.difficulty].fg }}
        >
          {f.opponent} ({f.home ? 'H' : 'A'})
        </span>
      ))}
    </span>
  );
}

const CHIP_ICON: Record<string, ReactNode> = {
  WILDCARD: <Repeat className="h-5 w-5" />,
  FREE_HIT: <Zap className="h-5 w-5" />,
  BENCH_BOOST: <Layers className="h-5 w-5" />,
  TRIPLE_CAPTAIN: <Star className="h-5 w-5" />,
};

/** The chips bar: Wildcard, Free Hit, Bench Boost and Triple Captain, each with its state and a Play / Cancel button. */
export function ChipsBar({ chips, onToggle, busy, wildcardHref = '/transfers' }: { chips: ChipState[] | undefined; onToggle: (c: ChipState) => void; busy?: string | null; wildcardHref?: string }) {
  if (!chips?.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
      {chips.map((c) => {
        const tone = chipTone(c);
        return (
          <div
            key={c.chip}
            title={c.help}
            className={clsx(
              'flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition',
              tone === 'active' ? 'border-gold bg-gold text-ink shadow-card' : tone === 'available' ? 'border-ink/10 bg-white shadow-card' : 'border-ink/5 bg-ink/[.03] text-ink/40',
            )}
          >
            <span className={clsx('flex h-9 w-9 items-center justify-center rounded-full', tone === 'active' ? 'bg-ink text-gold' : tone === 'available' ? 'bg-pitch-50 text-pitch' : 'bg-ink/5')}>{CHIP_ICON[c.chip]}</span>
            <span className="text-xs font-bold leading-tight sm:text-sm">{c.label}</span>
            {c.chip === 'WILDCARD' && c.status === 'AVAILABLE' ? (
              <Link to={wildcardHref} className="rounded-full bg-ink px-3 py-1 text-[11px] font-bold text-white hover:bg-ink-700">
                {chipStatusText(c)}
              </Link>
            ) : c.status === 'AVAILABLE' || (c.status === 'ACTIVE' && c.chip !== 'WILDCARD') ? (
              <button
                disabled={busy === c.chip}
                onClick={() => onToggle(c)}
                className="rounded-full bg-ink px-3 py-1 text-[11px] font-bold text-white hover:bg-ink-700"
              >
                {busy === c.chip ? '…' : c.status === 'ACTIVE' ? 'Cancel' : 'Play'}
              </button>
            ) : (
              <span className="text-[11px] font-semibold">{chipStatusText(c)}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A banner under the chips when one is active. */
export function ActiveChipBanner({ chip }: { chip: ChipState | null }) {
  if (!chip) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl bg-gold-50 px-3 py-2 text-sm text-ink">
      <Rocket className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
      <span>
        <b>{chip.label} is active.</b> {chip.help}
      </span>
    </div>
  );
}

export interface ListRow {
  key: string;
  player: Player;
  badge?: 'C' | 'V' | null;
  fixtures?: UpcomingFixture[];
  right?: ReactNode;
  muted?: boolean;
  highlighted?: boolean;
  isNew?: boolean;
}

/** List view (the alternative to the pitch): grouped by position, with price, form, points and next fixtures. */
export function SquadList({ groups, onSelect }: { groups: { title: string; rows: ListRow[] }[]; onSelect?: (key: string) => void }) {
  return (
    <div className="card overflow-hidden">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="grid grid-cols-[1fr_56px_48px_48px] items-center gap-2 bg-ink px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-white/70 sm:grid-cols-[1fr_64px_56px_56px_170px]">
            <span>{g.title}</span>
            <span className="text-right">Price</span>
            <span className="text-right">Form</span>
            <span className="text-right">Pts</span>
            <span className="hidden sm:block">Next fixtures</span>
          </div>
          {g.rows.map((r) => (
            <button
              key={r.key}
              onClick={() => onSelect?.(r.key)}
              className={clsx(
                'grid w-full grid-cols-[1fr_56px_48px_48px] items-center gap-2 border-b border-ink/5 px-3 py-2 text-left text-sm hover:bg-pitch-50/50 sm:grid-cols-[1fr_64px_56px_56px_170px]',
                r.muted && 'opacity-40',
                r.highlighted && 'bg-gold-50',
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <ClubCrest club={r.player.club} size={26} />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 truncate font-semibold">
                    {r.player.lastName || r.player.firstName}
                    {r.badge && <span className={clsx('flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-extrabold', r.badge === 'C' ? 'bg-gold text-ink' : 'bg-ink text-white')}>{r.badge}</span>}
                    {r.isNew && <span className="chip bg-win-50 text-win-700">new</span>}
                    <AvailabilityFlag player={r.player} />
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-ink/50">
                    <PosChip pos={r.player.position} /> {r.player.club.shortName}
                  </span>
                </span>
              </span>
              <span className="text-right tabular-nums">{price(r.player.price)}</span>
              <span className="text-right tabular-nums">{r.player.stats?.form ?? 0}</span>
              <span className="text-right font-bold tabular-nums">{r.right ?? r.player.stats?.totalPoints ?? 0}</span>
              <span className="hidden sm:block">
                <FixturePills fixtures={r.fixtures} />
              </span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export const groupByPosition = <T extends { player: Player }>(rows: T[]) => POSITIONS.map((pos) => ({ title: POSITION_LABEL[pos], rows: rows.filter((r) => r.player.position === pos) })).filter((g) => g.rows.length);

/** The top of the player card: shirt, name, club, the four key numbers and the next fixtures. */
export function PlayerCardHeader({ player, fixtures }: { player: Player; fixtures?: UpcomingFixture[] }) {
  const level = availabilityLevel(player);
  const note = availabilityText(player);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-2xl bg-ink p-3 text-white">
        <Shirt primary={player.club.primaryColor} secondary={player.club.secondaryColor} gk={player.position === 'GK'} size={52} />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wider text-gold">{player.position} · {player.club.name}</div>
          <div className="truncate font-display text-lg font-bold">
            {player.firstName} {player.lastName}
          </div>
        </div>
      </div>
      {note && <div className={clsx('rounded-xl px-3 py-2 text-sm font-medium', level === 'red' ? 'bg-clay text-white' : level === 'amber' ? 'bg-amber-400 text-ink' : 'bg-paper')}>{note}</div>}
      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          ['Price', price(player.price)],
          ['Form', player.stats?.form ?? 0],
          ['Total pts', player.stats?.totalPoints ?? 0],
          ['Selected', `${player.stats?.selectedByPct ?? 0}%`],
        ].map(([l, v]) => (
          <div key={l as string} className="rounded-xl bg-paper px-1 py-2">
            <div className="font-display text-base font-bold tabular-nums">{v}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">{l}</div>
          </div>
        ))}
      </div>
      {!!fixtures?.length && (
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-ink/50">Next fixtures</div>
          <FixturePills fixtures={fixtures} size="md" />
        </div>
      )}
    </div>
  );
}

export function SheetAction({ icon, children, onClick, disabled, tone = 'ghost' }: { icon?: ReactNode; children: ReactNode; onClick?: () => void; disabled?: boolean; tone?: 'ghost' | 'gold' | 'dark' }) {
  return (
    <button className={clsx('justify-start', tone === 'gold' ? 'btn-primary bg-gold text-ink hover:bg-gold-600' : tone === 'dark' ? 'btn-dark' : 'btn-ghost')} disabled={disabled} onClick={onClick}>
      {icon} {children}
    </button>
  );
}

export const icons = { swap: <ArrowLeftRight className="h-4 w-4" />, info: <Info className="h-4 w-4" /> };
