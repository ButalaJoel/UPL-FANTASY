import { colors, newsImageUrl, sourceSite, timeAgo, useClubs, useNewsArticle } from '@kiwanja/client';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Image, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { ClubCrest } from '@/components/brand';
import { NewsBody, NewsTile } from '@/components/News';
import { ArticleVideo } from '@/components/NewsHub';
import { Empty, Ionicons, Loading, Screen } from '@/components/ui';
import { currentServer } from '@/lib/session';

export default function ArticleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: a, isLoading, error, refetch, isRefetching } = useNewsArticle(slug);
  const clubs = useClubs();
  if (isLoading) return <Loading />;
  if (error || !a) return <Empty icon="newspaper-outline" title="Article not found" />;
  const cover = newsImageUrl(a.coverImageUrl);
  const share = () => Share.share({ message: `${a.title}\n${currentServer()}/news/${a.slug}` }).catch(() => undefined);
  return (
    <Screen padded={false} onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen
        options={{
          title: a.category,
          headerRight: () => (
            <Pressable onPress={share} hitSlop={10} accessibilityLabel="Share">
              <Ionicons name="share-outline" size={22} color={colors.white} />
            </Pressable>
          ),
        }}
      />
      {a.videoUrl ? <ArticleVideo url={a.videoUrl} poster={a.coverImageUrl} /> : cover ? <Image source={{ uri: cover }} style={styles.cover} resizeMode="cover" /> : null}
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        <Text style={styles.kicker}>{a.category}</Text>
        <Text style={styles.title}>{a.title}</Text>
        {a.summary ? <Text style={styles.summary}>{a.summary}</Text> : null}
        <Text style={styles.meta}>
          {a.author ? `${a.author} · ` : ''}
          {timeAgo(a.publishedAt)} · {a.sourceUrl ? `via ${sourceSite(a.sourceUrl)}` : `${a.readingMinutes} min read`}
        </Text>
        <View style={styles.rule} />
        {a.body ? <NewsBody body={a.body} /> : null}
        {a.sourceUrl ? (
          <Pressable onPress={() => Linking.openURL(a.sourceUrl!)} style={({ pressed }) => [styles.source, pressed && { opacity: 0.85 }]} accessibilityRole="link">
            <View style={{ flex: 1 }}>
              <Text style={styles.sourceKicker}>From {a.sourceName}</Text>
              <Text style={styles.sourceTitle}>Read the full story on {sourceSite(a.sourceUrl)}</Text>
            </View>
            <Ionicons name="open-outline" size={20} color={colors.white} />
          </Pressable>
        ) : null}
        {a.clubIds.length ? (
          <View style={styles.clubs}>
            {clubs.data
              ?.filter((c) => a.clubIds.includes(c.id))
              .map((c) => (
                <Pressable key={c.id} onPress={() => router.push(`/club/${c.id}`)} style={styles.clubChip}>
                  <ClubCrest club={c} size={22} />
                  <Text style={styles.clubName}>{c.name}</Text>
                </Pressable>
              ))}
          </View>
        ) : null}
      </View>
      {a.more?.length ? (
        <View style={{ gap: 10, marginTop: 8 }}>
          <Text style={[styles.h2, { paddingHorizontal: 16 }]}>Read next</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
            {a.more.map((m) => (
              <NewsTile key={m.id} a={m} width={180} />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%', aspectRatio: 16 / 10, backgroundColor: colors.ink },
  kicker: { color: colors.pitch, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 6 },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, lineHeight: 33, letterSpacing: -0.5 },
  summary: { fontSize: 17, color: 'rgba(10,31,60,.7)', lineHeight: 24 },
  meta: { fontSize: 12, color: colors.muted },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: 4 },
  h2: { fontSize: 20, fontWeight: '800', color: colors.ink },
  source: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.ink, borderRadius: 16, padding: 16, marginTop: 8 },
  sourceKicker: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  sourceTitle: { color: colors.white, fontSize: 16, fontWeight: '800', marginTop: 2 },
  clubs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  clubChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: 999, paddingVertical: 4, paddingLeft: 4, paddingRight: 12, borderWidth: 1, borderColor: colors.line },
  clubName: { fontSize: 13, fontWeight: '700', color: colors.ink },
});
