import { BRAND, searchPlayers, useClubs, usePlayers } from '@kiwanja/client';
import { BarChart3, Database, ListOrdered, Newspaper, Search, Trophy, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClubCrest } from '../../components/brand';
import { TeamVoteCard } from '../../components/TeamVoteCard';
import { PotwVote } from '../../components/PotwVote';
import { PageHeader } from '../../components/ui';
import { price } from '../../lib/format';

const SHORTCUTS = [
  { to: '/table', label: 'League table', icon: ListOrdered },
  { to: '/stats', label: 'Player stats', icon: BarChart3 },
  { to: '/players', label: 'Player prices', icon: Users },
  { to: '/news', label: 'All news', icon: Newspaper },
  { to: '/leagues', label: 'Fantasy leagues', icon: Trophy },
  { to: '/data', label: 'How our data works', icon: Database },
];

/** Explore: search every player and club, browse the 18 clubs, and jump to the rest of the app. */
export function ExplorePage() {
  const [q, setQ] = useState('');
  const clubs = useClubs();
  const players = usePlayers();
  const needle = q.trim().toLowerCase();
  const clubHits = needle ? (clubs.data ?? []).filter((c) => `${c.name} ${c.shortName}`.toLowerCase().includes(needle)) : [];
  const playerHits = needle.length >= 2 ? searchPlayers(players.data?.players ?? [], q).slice(0, 12) : [];
  return (
    <div className="space-y-6">
      <PageHeader title="Explore" subtitle={`Players, clubs and stats from the ${BRAND.league}.`} />
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink/40" />
        <input className="input py-3 pl-10 text-base" placeholder="Search players and clubs" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      </label>

      {needle ? (
        <section className="card divide-y divide-ink/5 overflow-hidden">
          {clubHits.map((c) => (
            <Link key={c.id} to={`/clubs/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-ink/5">
              <ClubCrest club={c} size={30} />
              <span className="flex-1 font-semibold">{c.name}</span>
              <span className="chip bg-ink/5 text-ink/60">Club</span>
            </Link>
          ))}
          {playerHits.map((p) => (
            <Link key={p.id} to={`/players/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-ink/5">
              <ClubCrest club={p.club} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.firstName} {p.lastName}</span>
                <span className="text-xs text-ink/50">{p.club.shortName} · {p.position} · {price(p.price)}</span>
              </span>
              <span className="chip bg-ink/5 text-ink/60">Player</span>
            </Link>
          ))}
          {!clubHits.length && !playerHits.length && <p className="px-4 py-6 text-center text-sm text-ink/50">{needle.length < 2 ? 'Keep typing…' : `Nothing found for "${q}".`}</p>}
        </section>
      ) : (
        <>
          <section>
            <h2 className="mb-3 font-display text-lg font-bold">Clubs</h2>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {(clubs.data ?? []).map((c) => (
                <Link key={c.id} to={`/clubs/${c.id}`} className="card flex flex-col items-center gap-2 p-3 text-center transition hover:ring-pitch/40">
                  <ClubCrest club={c} size={44} />
                  <span className="line-clamp-2 text-xs font-semibold leading-tight">{c.name}</span>
                </Link>
              ))}
            </div>
          </section>
          <section>
            <h2 className="mb-3 font-display text-lg font-bold">Go to</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {SHORTCUTS.map((s) => (
                <Link key={s.to} to={s.to} className="card flex items-center gap-3 p-4 font-semibold transition hover:ring-pitch/40">
                  <s.icon className="h-5 w-5 text-pitch" /> {s.label}
                </Link>
              ))}
            </div>
          </section>
          <TeamVoteCard />
          <PotwVote />
        </>
      )}
    </div>
  );
}
