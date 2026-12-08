import { useAuth, useClubs, useNewsFeed, useNewsStories } from '@kiwanja/client';
import { NEWS_CATEGORIES } from '@kiwanja/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NewsHero, NewsRow, NewsTile, StoryCarousel } from '@/components/News';
import { Button, Card, Empty, ErrorView, Loading, Screen } from '@/components/ui';
import { colors } from '@kiwanja/client';

/** The "Latest" tab: stories along the top, the lead story, then the rest of the news. */
export default function NewsTab() {
  const stories = useNewsStories();
  const { user } = useAuth();
  const clubs = useClubs();
  const myClub = clubs.data?.find((c) => c.id === user?.favouriteClubId);
  const [category, setCategory] = useState('');
  const [club, setClub] = useState('');
  const feed = useNewsFeed(category || undefined, 20, club || undefined);
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const featured = !category && !club ? feed.data?.pages[0]?.featured : null;
  const rest = items.filter((a) => a.id !== featured?.id);
  const tiles = rest.slice(0, 4);
  const list = rest.slice(4);
  return (
    <Screen
      padded={false}
      style={{ paddingTop: 16 }}
      refreshing={feed.isRefetching}
      onRefresh={() => {
        stories.refetch();
        feed.refetch();
      }}
    >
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
            {list.length ? (
              <Card>
                <Text style={styles.h2}>More news</Text>
                {list.map((a) => (
                  <NewsRow key={a.id} a={a} />
                ))}
              </Card>
            ) : null}
            {feed.hasNextPage ? <Button variant="ghost" title="Load more" loading={feed.isFetchingNextPage} onPress={() => feed.fetchNextPage()} /> : null}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  pillOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  h2: { fontSize: 18, fontWeight: '800', color: colors.ink, marginBottom: 4 },
});
