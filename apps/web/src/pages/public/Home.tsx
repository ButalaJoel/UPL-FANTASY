import { buildHallOfFame, useAuth, useClubs, useNewsFeed, useNewsStories, useSeasonStats, useStatuses, useTable, useVideoFeed, type NewsSummary } from '@kiwanja/client';
import { useQuery } from '@tanstack/react-query';
import { Radio } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { MatchdayBanner, ResultsStack } from '../../components/broadcast';
import { ClubCrest, LogoMark } from '../../components/brand';
import { FixtureRow } from '../../components/FixtureRow';
import { NewsRow } from '../../components/news';
import { CardStrip, FameCard, HeroSlider, HubEmpty, HubSection, NewsCard, PartnersStrip, StatsProviderBadge, StatusRow, targetHref, VideoCard } from '../../components/newsHub';
import { PotwVote } from '../../components/PotwVote';
import { QuizCard } from '../../components/Quiz';
import { LeagueTable } from '../../components/season';
import { Loading } from '../../components/ui';
import { useMeta, type Fixture } from '../../hooks/data';
import { api } from '../../lib/api';
import { isFinished, isLive } from '../../lib/format';

export interface Standings {
  gameweek: { id: string; number: number; status: string } | null;
  total: number;
  rows: { rank: number; teamId: string; teamName: string; manager: { displayName: string; avatarColor: string; avatarUrl: string | null }; totalPoints: number; confirmedTotal: number; gameweekPoints: number; gameweekConfirmed: number }[];
}

const items = (feed: { data?: { pages: { items: NewsSummary[] }[] } }) => feed.data?.pages[0]?.items ?? [];

/**
 * The News tab, top to bottom: statuses, the hero slider, small news cards, the table, features,
 * more news, matchweek moments, the hall of fame, quiz and polls, fantasy and club news, videos,
 * community projects, and the league's partners.
 */
export function HomePage() {
  const { user } = useAuth();
  const { data: meta } = useMeta();
  const current = meta?.currentGameweek;
  const fixtures = useQuery({ queryKey: ['fixtures', 'gw', current?.number], queryFn: () => api<Fixture[]>(`/fixtures?gameweek=${current!.number}`), enabled: !!current });
  const statuses = useStatuses();
  const stories = useNewsStories();
  const table = useTable();
  const stats = useSeasonStats();
  const clubs = useClubs();
  const feed = useNewsFeed(undefined, 24);
  const features = useNewsFeed('Feature', 6);
  const moments = useNewsFeed('Matchweek Moments', 6);
  const fantasy = useNewsFeed('Fantasy Tips', 6);
  const clubNews = useNewsFeed('Club News', 6);
  const community = useNewsFeed('Community', 6);
  const highlights = useNewsFeed('Highlights', 6);
  const videos = useVideoFeed(12);

  const all = items(feed);
  const featured = feed.data?.pages[0]?.featured;
  const slides = [...(featured ? [featured] : []), ...all.filter((a) => a.id !== featured?.id && a.coverImageUrl)].slice(0, 5);
  const used = new Set(slides.map((a) => a.id));
  const cards = all.filter((a) => !used.has(a.id)).slice(0, 6);
  cards.forEach((a) => used.add(a.id));
  const more = all.filter((a) => !used.has(a.id)).slice(0, 8);
  const vids = videos.data?.items ?? [];
  const suggested = vids[0];
  const archive = vids.slice(1);
  const fame = buildHallOfFame(table.data?.rows, stats.data);
  const liveFixtures = fixtures.data?.filter((f) => isLive(f.status)) ?? [];
  const finishedFixtures = fixtures.data?.filter((f) => isFinished(f.status)) ?? [];
  const navigate = useNavigate();
  const matchdaySubtitle = fixtures.data?.length
    ? `${fixtures.data.length} matches · ${new Date(fixtures.data[0].kickoffAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`
    : undefined;
  const followed = new Set(user?.followedClubIds ?? []);
  const clubList = [...(clubs.data ?? [])].sort((a, b) => Number(followed.has(b.id)) - Number(followed.has(a.id)));
  const momentItems = items(moments).length ? items(moments) : all.filter((a) => a.category === 'Player of the Week' || a.category === 'Team of the Week').slice(0, 6);

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LogoMark className="h-9 w-9" />
          <div className="leading-none">
            <h1 className="font-display text-2xl font-extrabold">News</h1>
            <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-ink/45">
              {meta?.season.name} season
            </div>
          </div>
        </div>
        <StatsProviderBadge />
      </div>

      <StatusRow groups={statuses.data?.groups} stories={stories.data} />

      {feed.isLoading ? <Loading /> : slides.length ? <HeroSlider items={slides} /> : <HubEmpty>No news yet. Stories written or imported in Data Ops appear here.</HubEmpty>}

      {cards.length > 0 && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {cards.map((a) => (
            <NewsCard key={a.id} a={a} />
          ))}
        </div>
      )}

      {current && !!fixtures.data?.length && liveFixtures.length === 0 && finishedFixtures.length === 0 && <MatchdayBanner number={current.number} subtitle={matchdaySubtitle} />}

      {finishedFixtures.length > 0 && liveFixtures.length === 0 && (
        <HubSection title="Full time" kicker={current?.name}>
          <ResultsStack fixtures={finishedFixtures} onOpen={(id) => navigate(`/match/${id}`)} />
        </HubSection>
      )}

      {(liveFixtures.length > 0 || fixtures.data?.length) && (
        <HubSection title={liveFixtures.length ? `${liveFixtures.length} live now` : current?.name ?? 'Fixtures'} kicker="Matches" to="/fixtures" action="All fixtures">
          <div className="card p-3">
            {liveFixtures.length > 0 && (
              <div className="mb-1 flex items-center gap-1.5 px-2 text-xs font-bold text-clay">
                <Radio className="h-3.5 w-3.5 animate-pulse" /> Live
              </div>
            )}
            {(liveFixtures.length ? liveFixtures : fixtures.data ?? []).slice(0, 6).map((f) => (
              <FixtureRow key={f.id} f={f} />
            ))}
          </div>
        </HubSection>
      )}

      {table.data && (
        <HubSection title="League table" kicker={`StarTimes UPL ${table.data.season}`} to="/table" action="Full table">
          <div className="card overflow-hidden">
            <LeagueTable rows={table.data.rows.slice(0, 8)} highlight={user?.favouriteClubId ?? undefined} compact />
          </div>
        </HubSection>
      )}

      <HubSection title="Latest news and features" kicker="Read" to="/news">
        {items(features).length ? <CardStrip items={items(features)} /> : more.length ? <CardStrip items={more.slice(0, 6)} /> : <HubEmpty>Features and long reads appear here.</HubEmpty>}
      </HubSection>

      {more.length > 0 && (
        <HubSection title="More news" to="/news">
          <div className="card divide-y divide-ink/5 p-2">
            {more.map((a) => (
              <NewsRow key={a.id} a={a} />
            ))}
          </div>
        </HubSection>
      )}

      <HubSection title="Best matchweek moments" kicker={current?.name}>
        {momentItems.length ? <CardStrip items={momentItems} /> : <HubEmpty>The best goals, saves and celebrations of the week. Post them in Data Ops under "Matchweek Moments".</HubEmpty>}
      </HubSection>

      {fame.length > 0 && (
        <HubSection title="Hall of Fame" kicker="This season's record holders" dark to="/stats" action="All stats">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {fame.map((f) => (
              <FameCard key={f.title} title={f.title} name={f.name} detail={f.detail} club={f.club} to={f.link ? targetHref(f.link) : undefined} />
            ))}
          </div>
        </HubSection>
      )}

      <HubSection title="Games, quizzes and polls" kicker="Play">
        <div className="grid gap-4 lg:grid-cols-2">
          <PotwVote />
          <QuizCard />
        </div>
      </HubSection>

      <HubSection title="Fantasy news" kicker="UPL Fantasy" to="/fantasy" action="Play">
        {items(fantasy).length ? <CardStrip items={items(fantasy)} /> : <HubEmpty>Tips, price changes and captain picks. Post them in Data Ops under "Fantasy Tips".</HubEmpty>}
      </HubSection>

      <HubSection title="News from the clubs" kicker="Clubs" to="/explore" action="All clubs">
        <div className="scrollbar-none -mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
          {clubList.map((c) => (
            <Link key={c.id} to={`/clubs/${c.id}`} className={`flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3 text-sm font-semibold ring-1 transition hover:ring-pitch ${followed.has(c.id) ? 'bg-gold-50 ring-gold' : 'bg-white ring-ink/10'}`}>
              <ClubCrest club={c} size={24} />
              {c.shortName}
            </Link>
          ))}
        </div>
        {items(clubNews).length ? <CardStrip items={items(clubNews)} /> : <HubEmpty>Club announcements appear here, tagged to each club&apos;s page.</HubEmpty>}
      </HubSection>

      <HubSection title="Match highlights" kicker="Watch">
        {items(highlights).length ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {items(highlights).map((a) => (
              <VideoCard key={a.id} a={a} />
            ))}
          </div>
        ) : (
          <HubEmpty>Goals and highlights from every match. Add a video link to an article in Data Ops and pick "Highlights".</HubEmpty>
        )}
      </HubSection>

      {suggested && (
        <HubSection title="Suggested video" kicker="Watch">
          <VideoCard a={suggested} big />
        </HubSection>
      )}

      <HubSection title="Watch the archive" kicker="Watch">
        {archive.length ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {archive.map((a) => (
              <VideoCard key={a.id} a={a} />
            ))}
          </div>
        ) : (
          <HubEmpty>Every video the league posts stays here: classic matches, interviews and documentaries.</HubEmpty>
        )}
      </HubSection>

      <HubSection title="Community projects" kicker="The league in the community">
        {items(community).length ? <CardStrip items={items(community)} /> : <HubEmpty>Grassroots, schools and charity work by the league and its clubs. Post them in Data Ops under "Community".</HubEmpty>}
      </HubSection>

      <HubSection title="Sponsors and partners" kicker="With thanks to">
        <PartnersStrip />
      </HubSection>
    </div>
  );
}
