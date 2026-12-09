import { colors, isNewArticle, newsImageUrl, sourceSite, storyCaption, timeAgo, type NewsSummary } from '@kiwanja/client';
import { parseNewsBody } from '@kiwanja/core';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Ionicons } from '@/components/ui';
import { useArticleLinker } from '@/components/NewsHub';

const openArticle = (slug: string) => router.push(`/news/${slug}`);

/** Cover picture, or a branded block with the section name when an article has none. */
export function NewsCover({ a, style, label = true }: { a: Pick<NewsSummary, 'coverImageUrl' | 'category'>; style?: StyleProp<ViewStyle>; label?: boolean }) {
  const src = newsImageUrl(a.coverImageUrl);
  if (src) return <Image source={{ uri: src }} style={[StyleSheet.absoluteFill, style as object]} resizeMode="cover" />;
  return (
    <View style={[StyleSheet.absoluteFill, styles.placeholder, style]}>
      <Ionicons name="newspaper" size={28} color={colors.gold} />
      {label ? <Text style={styles.placeholderText}>{a.category}</Text> : null}
    </View>
  );
}

function NewBadge({ a }: { a: Pick<NewsSummary, 'publishedAt'> }) {
  if (!isNewArticle(a.publishedAt)) return null;
  return (
    <View style={styles.newBadge}>
      <Text style={styles.newBadgeText}>New</Text>
    </View>
  );
}

/** Tall picture card with the headline over a dark fade. */
export function NewsTile({ a, width = 220 }: { a: NewsSummary; width?: number }) {
  return (
    <Pressable onPress={() => openArticle(a.slug)} style={({ pressed }) => [styles.tile, { width, height: width * 1.25 }, pressed && { opacity: 0.9 }]}>
      <NewsCover a={a} />
      <NewBadge a={a} />
      <View style={styles.tileFade}>
        <Text style={styles.kicker} numberOfLines={1}>
          {a.category}
          {a.sourceUrl ? <Text style={{ color: 'rgba(255,255,255,.6)' }}> · {sourceSite(a.sourceUrl)}</Text> : null}
        </Text>
        <Text style={styles.tileTitle} numberOfLines={3}>
          {a.title}
        </Text>
      </View>
    </Pressable>
  );
}

/** Big lead story. */
export function NewsHero({ a }: { a: NewsSummary }) {
  const { width } = useWindowDimensions();
  return (
    <Pressable onPress={() => openArticle(a.slug)} style={({ pressed }) => [styles.tile, { width: '100%', height: Math.min(420, (width - 32) * 1.05) }, pressed && { opacity: 0.9 }]}>
      <NewsCover a={a} />
      <NewBadge a={a} />
      <View style={[styles.tileFade, { padding: 18 }]}>
        <Text style={styles.kicker}>{a.category}</Text>
        <Text style={[styles.tileTitle, { fontSize: 24, lineHeight: 29 }]} numberOfLines={3}>
          {a.title}
        </Text>
        {a.summary ? (
          <Text style={styles.heroSummary} numberOfLines={2}>
            {a.summary}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Row card: picture left, headline right. */
export function NewsRow({ a }: { a: NewsSummary }) {
  return (
    <Pressable onPress={() => openArticle(a.slug)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={styles.rowImage}>
        <NewsCover a={a} label={false} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.kicker, { color: colors.pitch }]}>{a.category}</Text>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {a.title}
        </Text>
        <Text style={styles.meta}>
          {timeAgo(a.publishedAt)} · {a.sourceUrl ? sourceSite(a.sourceUrl) : `${a.readingMinutes} min read`}
        </Text>
      </View>
    </Pressable>
  );
}

/** Horizontal strip of story circles, as in the Premier League app. */
export function StoryCarousel({ stories, light }: { stories: NewsSummary[] | undefined; light?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!stories?.length) return null;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingHorizontal: 16 }}>
        {stories.map((s, i) => (
          <Pressable key={s.id} onPress={() => setOpen(i)} style={styles.story} accessibilityLabel={`Story: ${s.title}`}>
            <View style={styles.storyRing}>
              <View style={styles.storyInner}>
                <View style={styles.storyCircle}>
                  <NewsCover a={s} label={false} />
                </View>
              </View>
            </View>
            <Text style={[styles.storyCaption, light && { color: colors.white }]} numberOfLines={2}>
              {storyCaption(s)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <StoryViewer stories={stories} index={open} onClose={() => setOpen(null)} />
    </>
  );
}

const STORY_MS = 6000;

/** Full-screen stories: tap right for next, left for previous; hold to pause. Each advances on its own. */
export function StoryViewer({ stories, index, onClose }: { stories: NewsSummary[]; index: number | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (index !== null) {
      setI(index);
      setElapsed(0);
    }
  }, [index]);
  const go = useCallback(
    (d: number) => {
      setElapsed(0);
      const n = i + d;
      if (n >= stories.length) onClose();
      else setI(Math.max(0, n));
    },
    [i, stories.length, onClose],
  );
  useEffect(() => {
    if (index === null || paused) return;
    const t = setInterval(() => setElapsed((e) => e + 100), 100);
    return () => clearInterval(t);
  }, [index, paused, i]);
  useEffect(() => {
    if (elapsed >= STORY_MS) go(1);
  }, [elapsed, go]);
  const s = stories[i];
  if (index === null || !s) return null;
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.ink }}>
        <NewsCover a={s} />
        <View style={styles.storyShadeTop} />
        <View style={styles.storyShadeBottom} />
        <Pressable style={styles.tapLeft} onPress={() => go(-1)} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} accessibilityLabel="Previous story" />
        <Pressable style={styles.tapRight} onPress={() => go(1)} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} accessibilityLabel="Next story" />
        <View style={[styles.storyTop, { top: insets.top + 8 }]} pointerEvents="box-none">
          <View style={styles.bars}>
            {stories.map((x, j) => (
              <View key={x.id} style={styles.bar}>
                <View style={[styles.barFill, { width: j < i ? '100%' : j > i ? '0%' : `${Math.min(100, (elapsed / STORY_MS) * 100)}%` }]} />
              </View>
            ))}
          </View>
          <View style={styles.storyHeader}>
            <Text style={styles.kicker}>{s.category}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close stories">
              <Ionicons name="close" size={28} color={colors.white} />
            </Pressable>
          </View>
        </View>
        <View style={[styles.storyBottom, { paddingBottom: insets.bottom + 20 }]}>
          <Text style={styles.storyTitle}>{s.title}</Text>
          {s.summary ? <Text style={styles.storySummary}>{s.summary}</Text> : null}
          <Button
            variant="gold"
            title="Read more"
            onPress={() => {
              onClose();
              openArticle(s.slug);
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

/** A picture in an article body, sized to its real shape once it loads. */
function BodyImage({ url, caption }: { url: string; caption: string }) {
  const [ratio, setRatio] = useState(16 / 9);
  const src = newsImageUrl(url) ?? '';
  useEffect(() => {
    Image.getSize(src, (w, h) => h && setRatio(w / h), () => undefined);
  }, [src]);
  return (
    <View style={{ marginHorizontal: -16 }}>
      <Image source={{ uri: src }} style={{ width: '100%', aspectRatio: ratio, backgroundColor: colors.faint }} accessibilityLabel={caption} />
      {caption ? <Text style={[styles.meta, { paddingHorizontal: 16, marginTop: 6 }]}>{caption}</Text> : null}
    </View>
  );
}

/** Article text: club and player names link to their pages, fantasy words to "How to play" (each once). */
export function NewsBody({ body }: { body: string }) {
  const link = useArticleLinker();
  const used = new Set<string>();
  return (
    <View style={{ gap: 16 }}>
      {parseNewsBody(body).map((b, i) =>
        b.type === 'h' ? (
          <Text key={i} style={styles.bodyHeading}>
            {b.text}
          </Text>
        ) : b.type === 'img' ? (
          <BodyImage key={i} url={b.url} caption={b.caption} />
        ) : (
          <Text key={i} style={styles.bodyText}>
            {link(b.text, used)}
          </Text>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: { backgroundColor: colors.pitch, alignItems: 'center', justifyContent: 'center', gap: 4 },
  placeholderText: { color: 'rgba(255,255,255,.9)', fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center', paddingHorizontal: 6 },
  tile: { borderRadius: 18, overflow: 'hidden', backgroundColor: colors.ink, justifyContent: 'flex-end' },
  tileFade: { backgroundColor: 'rgba(10,31,60,.82)', padding: 12, paddingTop: 10 },
  kicker: { color: colors.gold, fontSize: 10, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  tileTitle: { color: colors.white, fontSize: 15, fontWeight: '800', lineHeight: 19, marginTop: 2 },
  heroSummary: { color: 'rgba(255,255,255,.75)', fontSize: 13, marginTop: 6 },
  newBadge: { position: 'absolute', top: 10, left: 10, backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  newBadgeText: { color: colors.ink, fontSize: 11, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  rowImage: { width: 110, height: 78, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.ink },
  rowTitle: { fontSize: 15, fontWeight: '800', color: colors.ink, lineHeight: 19, marginTop: 1 },
  meta: { fontSize: 12, color: colors.muted, marginTop: 4 },
  story: { width: 84, alignItems: 'center', gap: 6 },
  storyRing: { borderRadius: 999, padding: 3, backgroundColor: colors.gold, borderWidth: 2, borderColor: colors.pitch },
  storyInner: { borderRadius: 999, padding: 2, backgroundColor: colors.paper },
  storyCircle: { width: 68, height: 68, borderRadius: 34, overflow: 'hidden', backgroundColor: colors.ink },
  storyCaption: { fontSize: 12, fontWeight: '800', color: colors.ink, textAlign: 'center', lineHeight: 15 },
  storyShadeTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 140, backgroundColor: 'rgba(10,31,60,.45)' },
  storyShadeBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '45%', backgroundColor: 'rgba(10,31,60,.7)' },
  tapLeft: { position: 'absolute', top: 100, bottom: 200, left: 0, width: '33%' },
  tapRight: { position: 'absolute', top: 100, bottom: 200, right: 0, width: '67%' },
  storyTop: { position: 'absolute', left: 12, right: 12, gap: 12 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,.3)', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.white },
  storyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  storyBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, gap: 12 },
  storyTitle: { color: colors.white, fontSize: 26, fontWeight: '800', lineHeight: 31 },
  storySummary: { color: 'rgba(255,255,255,.8)', fontSize: 14, lineHeight: 20 },
  bodyHeading: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: 4 },
  bodyText: { fontSize: 17, lineHeight: 27, color: 'rgba(10,31,60,.85)' },
});
