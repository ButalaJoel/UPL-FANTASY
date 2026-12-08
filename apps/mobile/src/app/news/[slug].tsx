import { colors, newsImageUrl, timeAgo, useNewsArticle } from '@kiwanja/client';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { NewsBody, NewsTile } from '@/components/News';
import { Empty, Ionicons, Loading, Screen } from '@/components/ui';
import { currentServer } from '@/lib/session';

export default function ArticleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: a, isLoading, error, refetch, isRefetching } = useNewsArticle(slug);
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
      {cover ? <Image source={{ uri: cover }} style={styles.cover} resizeMode="cover" /> : null}
      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        <Text style={styles.kicker}>{a.category}</Text>
        <Text style={styles.title}>{a.title}</Text>
        {a.summary ? <Text style={styles.summary}>{a.summary}</Text> : null}
        <Text style={styles.meta}>
          {a.author ? `${a.author} · ` : ''}
          {timeAgo(a.publishedAt)} · {a.readingMinutes} min read
        </Text>
        <View style={styles.rule} />
        <NewsBody body={a.body} />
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
  summary: { fontSize: 17, color: 'rgba(11,26,20,.7)', lineHeight: 24 },
  meta: { fontSize: 12, color: colors.muted },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: 4 },
  h2: { fontSize: 20, fontWeight: '800', color: colors.ink },
});
