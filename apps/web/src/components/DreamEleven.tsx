/** A best eleven on the pitch, with its top scorer below. */
import { playerShortName, type DreamXI } from '@kiwanja/client';
import { Star } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Pitch } from './Pitch';

export function DreamEleven({ xi, starLabel }: { xi: DreamXI; starLabel: string }) {
  const navigate = useNavigate();
  const { player, points } = xi.star;
  return (
    <div className="space-y-3">
      <Pitch
        starters={xi.players.map((p) => ({ key: p.player.id, position: p.player.position, name: playerShortName(p.player), club: p.player.club, caption: `${p.points} pts`, badge: p.player.id === player.id ? '★' : null }))}
        onSelect={(id) => navigate(`/players/${id}`)}
      />
      <Link to={`/players/${player.id}`} className="card flex items-center gap-3 p-3 hover:ring-pitch/40">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold/15 text-gold">
          <Star className="h-6 w-6 fill-gold" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-ink/45">{starLabel}</span>
          <span className="block truncate font-display font-extrabold">
            {player.firstName} {player.lastName}
          </span>
          <span className="block text-xs text-ink/55">{player.club.name}</span>
        </span>
        <span className="text-right">
          <span className="block font-display text-2xl font-extrabold tabular-nums">{points}</span>
          <span className="text-[11px] font-semibold text-ink/45">points</span>
        </span>
      </Link>
    </div>
  );
}
