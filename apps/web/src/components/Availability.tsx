import { availabilityLevel, availabilityText, chanceOf, type Availability } from '@kiwanja/core';
import clsx from 'clsx';

/** FPL-style flag: amber for a doubt, red for out. Nothing when fit. */
export function AvailabilityFlag({ player, className }: { player: Availability; className?: string }) {
  const level = availabilityLevel(player);
  if (level === 'none') return null;
  return (
    <span
      title={availabilityText(player) ?? ''}
      className={clsx('inline-flex h-4 min-w-4 items-center justify-center rounded px-1 text-[10px] font-bold leading-none', level === 'red' ? 'bg-red-600 text-white' : 'bg-amber-400 text-ink', className)}
    >
      {level === 'red' ? '!' : `${chanceOf(player)}%`}
    </span>
  );
}

/** The news banner on a player: status, note, chance of playing and expected return. */
export function AvailabilityBanner({ player, className }: { player: Availability; className?: string }) {
  const text = availabilityText(player);
  if (!text) return null;
  const level = availabilityLevel(player);
  return <div className={clsx('rounded-xl px-3 py-2 text-sm font-medium', level === 'red' ? 'bg-red-600 text-white' : level === 'amber' ? 'bg-amber-400 text-ink' : 'bg-white/15', className)}>{text}</div>;
}
