import { errorMessage, useAuth, usePlayerOfWeekVote } from '@kiwanja/client';
import clsx from 'clsx';
import { Check, Vote } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ClubCrest } from './brand';

/** Fan vote for the Player of the Week, from the latest gameweek's top fantasy scorers. */
export function PotwVote() {
  const { user } = useAuth();
  const { poll, vote } = usePlayerOfWeekVote();
  const p = poll.data;
  if (!p || !p.candidates.length) return null;
  const voted = !!p.myVote;
  return (
    <section className="overflow-hidden rounded-3xl bg-ink text-white shadow-card">
      <div className="flex flex-wrap items-end justify-between gap-2 bg-gradient-to-r from-pitch to-ink p-5">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{p.gameweek.name} · Fan vote</div>
          <h2 className="mt-1 font-display text-2xl font-extrabold">Player of the Week</h2>
          <p className="text-sm text-white/70">{voted ? 'Thanks for voting. You can change your pick until the next gameweek is scored.' : 'Pick the standout player from this week’s matches.'}</p>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
          <Vote className="h-4 w-4 text-gold" /> {p.totalVotes} {p.totalVotes === 1 ? 'vote' : 'votes'}
        </div>
      </div>
      <div className="grid gap-2 p-4 sm:grid-cols-2">
        {p.candidates.map((c) => {
          const mine = p.myVote === c.player.id;
          return (
            <div key={c.player.id} className={clsx('relative overflow-hidden rounded-2xl bg-white/5 ring-1', mine ? 'ring-gold' : 'ring-white/10')}>
              {voted && <div className="absolute inset-y-0 left-0 bg-pitch/40" style={{ width: `${c.pct}%` }} />}
              <div className="relative flex items-center gap-3 p-3">
                <ClubCrest club={c.player.club} size={34} />
                <Link to={`/players/${c.player.id}`} className="min-w-0 flex-1">
                  <div className="truncate font-semibold">
                    {c.player.firstName} {c.player.lastName}
                  </div>
                  <div className="truncate text-xs text-white/60">
                    {c.player.position} · {c.match} · {c.points} pts
                  </div>
                </Link>
                {voted ? (
                  <span className="flex items-center gap-1 font-display text-lg font-bold tabular-nums">
                    {mine && <Check className="h-4 w-4 text-gold" />}
                    {c.pct}%
                  </span>
                ) : user ? (
                  <button className="btn-gold px-3 py-1.5 text-xs" disabled={vote.isPending} onClick={() => vote.mutate(c.player.id)}>
                    Vote
                  </button>
                ) : null}
                {voted && !mine && user && (
                  <button className="text-[11px] font-semibold text-white/60 underline" disabled={vote.isPending} onClick={() => vote.mutate(c.player.id)}>
                    Switch
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {!user && (
        <div className="px-4 pb-4 text-sm text-white/70">
          <Link to="/login" className="font-semibold text-gold underline">
            Sign in
          </Link>{' '}
          to vote.
        </div>
      )}
      {vote.error && <div className="px-4 pb-4 text-sm text-clay">{errorMessage(vote.error)}</div>}
    </section>
  );
}
