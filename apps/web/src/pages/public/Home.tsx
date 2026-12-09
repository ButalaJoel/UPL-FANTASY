import { useClubs, useNewsFeed, useNewsStories, useTable } from '@kiwanja/client';
import { LeagueTable } from '../../components/season';
import { PotwVote } from '../../components/PotwVote';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ClubCrest, LogoMark } from '../../components/brand';
import { FixtureRow } from '../../components/FixtureRow';
import { DataNotice } from '../../components/layouts';
import { NewsTile, StoryCarousel } from '../../components/news';
import { Loading } from '../../components/ui';
import { useAuth } from '../../hooks/auth';
import { useMeta, type Fixture } from '../../hooks/data';
import { api } from '../../lib/api';
import { isLive } from '../../lib/format';

export interface Standings {
  gameweek: { id: string; number: number; status: string } | null;
  total: number;
  rows: { rank: number; teamId: string; teamName: string; manager: { displayName: string; avatarColor: string; avatarUrl: string | null }; totalPoints: number; confirmedTotal: number; gameweekPoints: number; gameweekConfirmed: number }[];
}

/** The "Latest" tab: what is happening in the UPL now. Fantasy has its own section (/fantasy). */
export function HomePage() {
  const { user } = useAuth();
  const { data: meta } = useMeta();
  const current = meta?.currentGameweek;
  const fixtures = useQuery({ queryKey: ['fixtures', 'gw', current?.number], queryFn: () => api<Fixture[]>(`/fixtures?gameweek=${current!.number}`), enabled: !!current });
  const next = meta?.nextGameweek;
  const nextFixtures = useQuery({ queryKey: ['fixtures', 'gw', next?.number], queryFn: () => api<Fixture[]>(`/fixtures?gameweek=${next!.number}`), enabled: !!next && next.id !== current?.id });
  const stories = useNewsStories();
  const clubs = useClubs();
  const table = useTable();
  const followed = new Set(user?.followedClubIds ?? []);
  const clubList = [...(clubs.data ?? [])].sort((a, b) => Number(followed.has(b.id)) - Number(followed.has(a.id)));
  const news = useNewsFeed(undefined, 6);
  const latest = news.data?.pages[0]?.items ?? [];
  const liveFixtures = fixtures.data?.filter((f) => isLive(f.status)) ?? [];

  return (
    <div className="space-y-6">
      <StoryCarousel stories={stories.data} />

      {clubList.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink/60">{followed.size ? 'Following' : 'Follow your club'}</h2>
            <Link to="/table" className="text-sm font-semibold text-pitch">
              Table
            </Link>
          </div>
          <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {clubList.map((c) => (
              <Link key={c.id} to={`/clubs/${c.id}`} className={`flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-sm font-semibold ring-1 transition hover:ring-pitch ${followed.has(c.id) ? 'bg-gold-50 ring-gold' : 'bg-white ring-ink/10'}`}>
                <ClubCrest club={c} size={26} />
                {c.shortName}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="league-bg relative overflow-hidden rounded-3xl p-5 text-white shadow-card md:p-8">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-gold">
              <LogoMark className="h-6 w-6 rounded-md" /> {meta?.season.competition} · {meta?.season.name}
            </div>
            <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight md:text-5xl">
              {liveFixtures.length ? `${liveFixtures.length} match${liveFixtures.length > 1 ? 'es' : ''} live now` : current?.name ?? 'This week in the UPL'}
            </h1>
            <p className="mt-2 max-w-lg text-sm text-white/75">News, results, the table and stats from every UPL club, with fantasy football on top.</p>
          </div>
          <Link to="/fantasy" className="btn-gold">
            Play UPL Fantasy <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <DataNotice />

      {latest.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Latest news</h2>
            <Link to="/news" className="text-sm font-semibold text-pitch">
              All news
            </Link>
          </div>
          <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
            {latest.map((a) => (
              <NewsTile key={a.id} a={a} className="w-[62vw] max-w-[240px] shrink-0 snap-start" />
            ))}
          </div>
        </section>
      )}

      <PotwVote />

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              {liveFixtures.length > 0 && <Radio className="h-4 w-4 animate-pulse text-clay" />}
              {current?.name ?? 'Fixtures'}
            </h2>
            <Link to="/fixtures" className="text-sm font-semibold text-pitch">
              All fixtures
            </Link>
          </div>
          {fixtures.isLoading ? <Loading /> : fixtures.data?.map((f) => <FixtureRow key={f.id} f={f} />)}
          {nextFixtures.data && nextFixtures.data.length > 0 && (
            <>
              <h3 className="mb-1 mt-4 text-xs font-bold uppercase tracking-wide text-ink/50">Next up · {next?.name}</h3>
              {nextFixtures.data.slice(0, 8).map((f) => (
                <FixtureRow key={f.id} f={f} />
              ))}
            </>
          )}
        </section>

        <div className="space-y-6">
          {table.data && (
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between p-4 pb-1">
                <h2 className="font-display text-lg font-bold">UPL table</h2>
                <Link to="/table" className="text-sm font-semibold text-pitch">
                  Full table
                </Link>
              </div>
              <LeagueTable rows={table.data.rows.slice(0, 6)} highlight={user?.favouriteClubId ?? undefined} compact />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
