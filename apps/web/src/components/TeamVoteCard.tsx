import { useTeamPoll } from '@kiwanja/client';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Shirt } from './brand';

/** Way in to the Team of the Week vote, next to the other polls. */
export function TeamVoteCard() {
  const { data: p } = useTeamPoll();
  if (!p) return null;
  const front = (p.fansTeam?.playerIds ?? []).flatMap((id) => p.candidates.filter((c) => c.player.id === id));
  const shown = (front.length ? front : p.candidates).filter((c) => c.player.position !== 'GK').slice(-3);
  return (
    <Link to="/team-of-the-week" className="pitch-bg flex items-center gap-4 rounded-3xl p-5 text-white shadow-card">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-white/80">{p.gameweek.name}</span>
        <span className="block font-display text-2xl font-extrabold leading-tight">{p.myTeam ? 'See the fans’ Team of the Week' : 'Pick your Team of the Week'}</span>
        <span className="mt-1 flex items-center gap-1 text-sm text-white/85">
          {p.totalVotes ? `${p.totalVotes} ${p.totalVotes === 1 ? 'fan has' : 'fans have'} voted` : 'Be the first to vote'} <ChevronRight className="h-4 w-4" />
        </span>
      </span>
      <span className="hidden -space-x-3 sm:flex" aria-hidden>
        {shown.map((c) => (
          <Shirt key={c.player.id} primary={c.player.club.primaryColor} secondary={c.player.club.secondaryColor} size={54} />
        ))}
      </span>
    </Link>
  );
}
