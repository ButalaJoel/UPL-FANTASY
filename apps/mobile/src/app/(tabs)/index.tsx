import { buildHallOfFame, colors, isLive, useAuth, useClubs, useFixtures, useMeta, useNewsFeed, useNewsStories, useSeasonStats, useStatuses, useTable, useVideoFeed, type NewsSummary } from '@kiwanja/client';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClubCrest, LogoMark } from '@/components/brand';
import { FixtureRow } from '@/components/FixtureRow';
import { NewsRow } from '@/components/News';
import { CardStrip, FameCard, HeroSlider, HubEmpty, HubSection, NewsCard, PartnersStrip, StatsProviderBadge, StatusRow, VideoCard } from '@/components/NewsHub';
import { TeamVoteCard } from '@/components/TeamVoteCard';
import { PotwVote } from '@/components/PotwVote';
import { QuizCard } from '@/components/Quiz';
import { LeagueTable } from '@/components/Season';
import { Card, Ionicons, Loading, Screen } from '@/components/ui';

const items = (feed: { data?: { pages: { items: NewsSummary[] }[] } }) => feed.data?.pages[0]?.items ?? [];

/**
 * The News tab, top to bottom: league logo and Nova Stats, statuses, the hero slider, small news cards,
 * matches, the table, features, more news, matchweek moments, hall of fame, quiz and polls,
 * fantasy and club news, videos, community projects, and the league's partners.
 */
export default function News() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const meta = useMeta();
  const current = meta.data?.currentGameweek;
  const fixtures = useFixtures(current?.number);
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
  const cards = all.filter((a) => !used.has(a.id)).slice(0, 4);
  cards.forEach((a) => used.add(a.id));
  const more = all.filter((a) => !used.has(a.id)).slice(0, 6);
  const vids = videos.data?.items ?? [];
  const fame = buildHallOfFame(table.data?.rows, stats.data);
  const live = fixtures.data?.filter((f) => isLive(f.status)) ?? [];
  const followed = new Set(user?.followedClubIds ?? []);
  const clubList = [...(clubs.data ?? [])].sort((a, b) => Number(followed.has(b.id)) - Number(followed.has(a.id)));
  const momentItems = items(moments).length ? items(moments) : all.filter((a) => a.category === 'Player of the Week' || a.category === 'Team of the Week').slice(0, 6);
  const refresh = () => {
    meta.refetch();
    fixtures.refetch();
    statuses.refetch();
    stories.refetch();
    feed.refetch();
    table.refetch();
    videos.refetch();
  };

  return (
    <Screen padded={false} onRefresh={refresh} refreshing={feed.isRefetching}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={styles.headerRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <LogoMark size={44} />
            <View>
              <Text style={styles.headerTitle}>News</Text>
              <Text style={styles.headerSub}>{meta.data?.season.name} season</Text>
            </View>
          </View>
          <StatsProviderBadge />
        </View>
      </View>

      <StatusRow groups={statuses.data?.groups} stories={stories.data} />

      {feed.isLoading ? <Loading /> : slides.length ? <HeroSlider items={slides} /> : <View style={{ paddingHorizontal: 16 }}><HubEmpty>No news yet. Stories written or imported in Data Ops appear here.</HubEmpty></View>}

      <View style={{ paddingHorizontal: 16, gap: 26 }}>
        {cards.length ? (
          <View style={{ gap: 12 }}>
            {[0, 2].map((r) =>
              cards[r] ? (
                <View key={r} style={{ flexDirection: 'row', gap: 12 }}>
                  <NewsCard a={cards[r]} />
                  {cards[r + 1] ? <NewsCard a={cards[r + 1]} /> : <View style={{ flex: 1 }} />}
                </View>
              ) : null,
            )}
          </View>
        ) : null}

        {fixtures.data?.length ? (
          <HubSection title={live.length ? `${live.length} live now` : current?.name ?? 'Fixtures'} kicker="Matches" action="All fixtures" onAction={() => router.push('/fixtures')}>
            <Card>{(live.length ? live : fixtures.data).slice(0, 6).map((f) => <FixtureRow key={f.id} f={f} />)}</Card>
          </HubSection>
        ) : null}

        {table.data ? (
          <HubSection title="League table" kicker={`StarTimes UPL ${table.data.season}`} action="Full table" onAction={() => router.push('/fixtures?view=table')}>
            <Card style={{ paddingHorizontal: 8 }}>
              <LeagueTable rows={table.data.rows} limit={8} highlight={user?.favouriteClubId} />
            </Card>
          </HubSection>
        ) : null}

        <HubSection title="Latest news and features" kicker="Read">
          {items(features).length ? <CardStrip items={items(features)} /> : more.length ? <CardStrip items={more} /> : <HubEmpty>Features and long reads appear here.</HubEmpty>}
        </HubSection>

        {more.length ? (
          <HubSection title="More news">
            <Card>
              {more.map((a) => (
                <NewsRow key={a.id} a={a} />
              ))}
            </Card>
          </HubSection>
        ) : null}

        <HubSection title="Best matchweek moments" kicker={current?.name}>
          {momentItems.length ? <CardStrip items={momentItems} /> : <HubEmpty>The best goals, saves and celebrations of the week.</HubEmpty>}
        </HubSection>

        {fame.length ? (
          <HubSection title="Hall of Fame" kicker="This season's record holders" dark action="All stats" onAction={() => router.push('/fixtures?view=stats')}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {fame.map((f) => (
                <FameCard key={f.title} title={f.title} name={f.name} detail={f.detail} club={f.club} link={f.link} />
              ))}
            </View>
          </HubSection>
        ) : null}

        <HubSection title="Games, quizzes and polls" kicker="Play">
          <View style={{ gap: 14 }}>
            <TeamVoteCard />
            <PotwVote />
            <QuizCard />
          </View>
        </HubSection>

        <HubSection title="Fantasy news" kicker="UPL Fantasy" action="Play" onAction={() => router.push('/fantasy')}>
          {items(fantasy).length ? <CardStrip items={items(fantasy)} /> : <HubEmpty>Tips, price changes and captain picks.</HubEmpty>}
        </HubSection>

        <HubSection title="News from the clubs" kicker="Clubs" action="All clubs" onAction={() => router.push('/explore')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
            {clubList.map((c) => (
              <Pressable key={c.id} onPress={() => router.push(`/club/${c.id}`)} style={[styles.clubChip, followed.has(c.id) && { backgroundColor: colors.goldLight, borderColor: colors.gold }]}>
                <ClubCrest club={c} size={24} />
                <Text style={{ fontWeight: '800', fontSize: 12, color: colors.ink }}>{c.shortName}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {items(clubNews).length ? <CardStrip items={items(clubNews)} /> : <HubEmpty>Club announcements appear here, tagged to each club&apos;s page.</HubEmpty>}
        </HubSection>

        <HubSection title="Match highlights" kicker="Watch">
          {items(highlights).length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
              {items(highlights).map((a) => (
                <VideoCard key={a.id} a={a} width={240} />
              ))}
            </ScrollView>
          ) : (
            <HubEmpty>Goals and highlights from every match.</HubEmpty>
          )}
        </HubSection>

        {vids[0] ? (
          <HubSection title="Suggested video" kicker="Watch">
            <VideoCard a={vids[0]} big />
          </HubSection>
        ) : null}

        <HubSection title="Watch the archive" kicker="Watch">
          {vids.length > 1 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {vids.slice(1).map((a) => (
                <View key={a.id} style={{ width: '47%', flexGrow: 1 }}>
                  <VideoCard a={a} />
                </View>
              ))}
            </View>
          ) : (
            <HubEmpty>Every video the league posts stays here: classic matches, interviews and documentaries.</HubEmpty>
          )}
        </HubSection>

        <HubSection title="Community projects" kicker="The league in the community">
          {items(community).length ? <CardStrip items={items(community)} /> : <HubEmpty>Grassroots, schools and charity work by the league and its clubs.</HubEmpty>}
        </HubSection>

        <HubSection title="Sponsors and partners" kicker="With thanks to">
          <PartnersStrip />
        </HubSection>

        <Pressable onPress={() => router.push('/rules' as never)} style={styles.rules}>
          <Ionicons name="book-outline" size={18} color={colors.pitch} />
          <Text style={{ flex: 1, fontWeight: '700', color: colors.ink }}>New to UPL Fantasy? Read how to play</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.ink, paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, marginBottom: 2 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { color: colors.white, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  headerSub: { color: 'rgba(255,255,255,.6)', fontSize: 12, fontWeight: '600' },
  clubChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: 999, paddingVertical: 5, paddingLeft: 5, paddingRight: 12, borderWidth: 1, borderColor: colors.line },
  rules: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.line },
});
