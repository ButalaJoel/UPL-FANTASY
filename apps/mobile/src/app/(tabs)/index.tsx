import { BRAND, colors, isLive, useAuth, useClubs, useFixtures, useMeta, useNewsFeed, useNewsStories, useTable } from '@kiwanja/client';
import { NEWS_CATEGORIES } from '@kiwanja/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClubCrest, Logo } from '@/components/brand';
import { FixtureRow } from '@/components/FixtureRow';
import { NewsHero, NewsRow, NewsTile, StoryCarousel } from '@/components/News';
import { PotwVote } from '@/components/PotwVote';
import { LeagueTable } from '@/components/Season';
import { Button, Card, Empty, ErrorView, Ionicons, Loading, Screen, SectionTitle } from '@/components/ui';

/** The "Latest" tab: what is happening in the UPL now. News first, then this week's matches and the table. */
export default function Latest() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const meta = useMeta();
  const current = meta.data?.currentGameweek;
  const fixtures = useFixtures(current?.number);
  const stories = useNewsStories();
  const clubs = useClubs();
  const table = useTable();
  const [category, setCategory] = useState('');
  const [club, setClub] = useState('');
  const feed = useNewsFeed(category || undefined, 20, club || undefined);
  const followed = new Set(user?.followedClubIds ?? []);
  const myClub = clubs.data?.find((c) => c.id === user?.favouriteClubId);
  const clubList = [...(clubs.data ?? [])].sort((a, b) => Number(followed.has(b.id)) - Number(followed.has(a.id)));
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const featured = !category && !club ? feed.data?.pages[0]?.featured : null;
  const rest = items.filter((a) => a.id !== featured?.id);
  const tiles = rest.slice(0, 4);
  const list = rest.slice(4);
  const live = fixtures.data?.filter((f) => isLive(f.status)).length ?? 0;
  const refresh = () => {
    meta.refetch();
    fixtures.refetch();
    stories.refetch();
    feed.refetch();
    table.refetch();
  };

  return (
    <Screen padded={false} onRefresh={refresh} refreshing={feed.isRefetching}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.stripeA} />
        <View style={styles.stripeB} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Logo light sub={BRAND.league} />
          {user ? (
            <Pressable onPress={() => router.push('/notifications')} hitSlop={10} accessibilityLabel="Notifications">
              <Ionicons name="notifications-outline" size={22} color={colors.white} />
            </Pressable>
          ) : (
            <Pressable onPress={() => router.push('/login')} style={styles.signIn}>
              <Text style={{ color: colors.ink, fontWeight: '800', fontSize: 12 }}>Sign in</Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.kicker}>
          {meta.data?.season.competition} · {meta.data?.season.name}
        </Text>
        <Text style={styles.title}>{live ? `${live} match${live > 1 ? 'es' : ''} live now` : current?.name ?? 'Latest'}</Text>
      </View>

      <StoryCarousel stories={stories.data} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {myClub ? (
          <Pressable onPress={() => setClub(club ? '' : myClub.id)} style={[styles.pill, !!club && styles.pillOn]} accessibilityState={{ selected: !!club }}>
            <Text style={[styles.pillText, !!club && { color: colors.white }]}>★ {myClub.shortName}</Text>
          </Pressable>
        ) : null}
        {['', ...NEWS_CATEGORIES].map((c) => {
          const on = c === category;
          return (
            <Pressable key={c || 'all'} onPress={() => setCategory(c)} style={[styles.pill, on && styles.pillOn]} accessibilityState={{ selected: on }}>
              <Text style={[styles.pillText, on && { color: colors.white }]}>{c || 'All'}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ paddingHorizontal: 16, gap: 16 }}>
        <ErrorView error={feed.error} onRetry={() => feed.refetch()} />
        {feed.isLoading ? (
          <Loading />
        ) : !items.length ? (
          <Card>
            <Empty icon="newspaper-outline" title={category ? `No ${category} articles yet` : 'No news yet'}>
              Stories, match reports and the Team of the Week will appear here.
            </Empty>
          </Card>
        ) : (
          <>
            {featured ? <NewsHero a={featured} /> : null}
            {tiles.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
                {tiles.map((a) => (
                  <NewsTile key={a.id} a={a} />
                ))}
              </ScrollView>
            ) : null}
          </>
        )}

        {!category && !club ? (
          <Card>
            <SectionTitle action="All fixtures" onAction={() => router.push('/fixtures')}>
              {live ? '🔴 ' : ''}
              {current?.name ?? 'Fixtures'}
            </SectionTitle>
            {fixtures.isLoading ? <Loading /> : fixtures.data?.length ? fixtures.data.map((f) => <FixtureRow key={f.id} f={f} />) : <Empty title="No fixtures" />}
          </Card>
        ) : null}

        {list.length ? (
          <Card>
            <Text style={styles.h2}>More news</Text>
            {list.map((a) => (
              <NewsRow key={a.id} a={a} />
            ))}
          </Card>
        ) : null}
        {feed.hasNextPage ? <Button variant="ghost" title="Load more" loading={feed.isFetchingNextPage} onPress={() => feed.fetchNextPage()} /> : null}

        {!category && !club ? (
          <>
            <PotwVote />
            {clubList.length ? (
              <View style={{ gap: 8 }}>
                <SectionTitle action="Explore" onAction={() => router.push('/explore')}>
                  {followed.size ? 'Following' : 'Follow your club'}
                </SectionTitle>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
                  {clubList.map((c) => (
                    <Pressable key={c.id} onPress={() => router.push(`/club/${c.id}`)} style={[styles.clubChip, followed.has(c.id) && { backgroundColor: colors.goldLight, borderColor: colors.gold }]}>
                      <ClubCrest club={c} size={24} />
                      <Text style={{ fontWeight: '800', fontSize: 12, color: colors.ink }}>{c.shortName}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}
            {table.data ? (
              <Card style={{ paddingHorizontal: 8 }}>
                <View style={{ paddingHorizontal: 8 }}>
                  <SectionTitle action="Full table" onAction={() => router.push('/fixtures?view=table')}>
                    UPL table
                  </SectionTitle>
                </View>
                <LeagueTable rows={table.data.rows} limit={6} highlight={user?.favouriteClubId} />
              </Card>
            ) : null}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.ink, paddingHorizontal: 18, paddingBottom: 20, gap: 6, overflow: 'hidden', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  stripeA: { position: 'absolute', right: 30, top: -40, width: 18, height: 260, backgroundColor: colors.gold, transform: [{ rotate: '28deg' }] },
  stripeB: { position: 'absolute', right: -14, top: -40, width: 40, height: 260, backgroundColor: colors.pitch, transform: [{ rotate: '28deg' }] },
  signIn: { backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  kicker: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase', marginTop: 12 },
  title: { color: colors.white, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  pill: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  pillOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  h2: { fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: 4 },
  clubChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: 999, paddingVertical: 5, paddingLeft: 5, paddingRight: 12, borderWidth: 1, borderColor: colors.line },
});
