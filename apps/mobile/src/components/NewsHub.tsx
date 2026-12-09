import {
  buildEntityIndex,
  colors,
  groupSeen,
  linkText,
  newsImageUrl,
  parseVideoUrl,
  PARTNERS,
  sourceSite,
  STATS_PROVIDER,
  statusSeenKey,
  storyCaption,
  timeAgo,
  useClubs,
  usePlayers,
  type LinkTarget,
  type NewsSummary,
  type StatusGroup,
} from '@kiwanja/client';
import { useEventListener } from 'expo';
import { router } from 'expo-router';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClubCrest, LEAGUE_LOGO } from '@/components/brand';
import { NewsCover, StoryViewer } from '@/components/News';
import { Button, Ionicons } from '@/components/ui';
import { storage } from '@/lib/storage';

const openArticle = (slug: string) => router.push(`/news/${slug}`);
export const targetPath = (t: LinkTarget) => (t.kind === 'club' ? `/club/${t.id}` : t.kind === 'player' ? `/player/${t.id}` : `/rules?section=${t.id}`);

/** "Stats by NOVA STATS": the stats partner credit, top right of the News tab. */
export function StatsProviderBadge() {
  return (
    <Pressable onPress={() => router.push('/data')} style={{ alignItems: 'flex-end' }} accessibilityLabel={`${STATS_PROVIDER.label} ${STATS_PROVIDER.name}`}>
      <Text style={s.providerLabel}>{STATS_PROVIDER.label.toUpperCase()}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <View style={s.providerDiamond} />
        <Text style={s.providerName}>{STATS_PROVIDER.name}</Text>
      </View>
    </Pressable>
  );
}

// ---------- Statuses ----------

function useSeen() {
  const [seen, setSeen] = useState<Set<string>>(new Set());
  useEffect(() => {
    storage.get(statusSeenKey).then((v) => {
      try {
        if (v) setSeen(new Set(JSON.parse(v) as string[]));
      } catch {
        /* ignore */
      }
    });
  }, []);
  const mark = useCallback((id: string) => {
    setSeen((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev).add(id);
      storage.set(statusSeenKey, JSON.stringify([...next].slice(-300)));
      return next;
    });
  }, []);
  return { seen, mark };
}

function GroupAvatar({ g, size }: { g: Pick<StatusGroup, 'club'>; size: number }) {
  if (g.club) return <ClubCrest club={g.club} size={size * 0.78} />;
  return <Image source={LEAGUE_LOGO} style={{ width: size * 0.8, height: size * 0.8 }} resizeMode="contain" />;
}

/** Status circles: the league first, then clubs, then the editors' story articles. Orange ring = new. */
export function StatusRow({ groups, stories }: { groups: StatusGroup[] | undefined; stories: NewsSummary[] | undefined }) {
  const { seen, mark } = useSeen();
  const [open, setOpen] = useState<number | null>(null);
  const [story, setStory] = useState<number | null>(null);
  const list = groups ?? [];
  if (!list.length && !stories?.length) return null;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingHorizontal: 16 }}>
        {list.map((g, i) => (
          <Pressable key={g.id} onPress={() => setOpen(i)} style={s.circleWrap} accessibilityLabel={`${g.name} status`}>
            <View style={[s.ring, groupSeen(g, seen) && s.ringSeen]}>
              <View style={s.circle}>
                <GroupAvatar g={g} size={64} />
              </View>
            </View>
            <Text style={s.circleLabel} numberOfLines={1}>
              {g.club?.shortName ?? g.name}
            </Text>
          </Pressable>
        ))}
        {stories?.map((st, i) => (
          <Pressable key={st.id} onPress={() => setStory(i)} style={s.circleWrap} accessibilityLabel={`Story: ${st.title}`}>
            <View style={[s.ring, seen.has(st.id) && s.ringSeen]}>
              <View style={[s.circle, { backgroundColor: colors.ink }]}>
                <NewsCover a={st} label={false} />
              </View>
            </View>
            <Text style={s.circleLabel} numberOfLines={2}>
              {storyCaption(st)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {open !== null ? <StatusViewer groups={list} start={open} onSeen={mark} onClose={() => setOpen(null)} /> : null}
      <StoryViewer
        stories={stories ?? []}
        index={story}
        onClose={() => {
          stories?.forEach((x) => mark(x.id));
          setStory(null);
        }}
      />
    </>
  );
}

const PHOTO_MS = 5000;
const TEXT_MS = 6000;

function StatusVideo({ url, onEnd, onProgress }: { url: string; onEnd: () => void; onProgress: (p: number) => void }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
    p.timeUpdateEventInterval = 0.2;
    p.play();
  });
  useEventListener(player, 'playToEnd', onEnd);
  useEventListener(player, 'timeUpdate', ({ currentTime }) => onProgress(player.duration ? currentTime / player.duration : 0));
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />;
}

/** Full-screen statuses: progress bars, tap to skip, hold to pause. Videos play to the end. */
function StatusViewer({ groups, start, onClose, onSeen }: { groups: StatusGroup[]; start: number; onClose: () => void; onSeen: (id: string) => void }) {
  const insets = useSafeAreaInsets();
  const [gi, setGi] = useState(start);
  const [ii, setIi] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [videoPct, setVideoPct] = useState(0);
  const [paused, setPaused] = useState(false);
  const g = groups[gi];
  const item = g?.items[ii];
  const video = item?.kind === 'VIDEO' ? parseVideoUrl(item.mediaUrl) : null;
  const duration = item?.kind === 'TEXT' ? TEXT_MS : PHOTO_MS;
  const go = useCallback(
    (d: number) => {
      setElapsed(0);
      setVideoPct(0);
      if (d > 0) {
        if (ii + 1 < g.items.length) setIi(ii + 1);
        else if (gi + 1 < groups.length) {
          setGi(gi + 1);
          setIi(0);
        } else onClose();
      } else if (ii > 0) setIi(ii - 1);
      else if (gi > 0) {
        setGi(gi - 1);
        setIi(groups[gi - 1].items.length - 1);
      }
    },
    [gi, ii, g, groups, onClose],
  );
  useEffect(() => {
    if (item) onSeen(item.id);
  }, [item, onSeen]);
  const timed = item?.kind !== 'VIDEO' || video?.type === 'youtube';
  useEffect(() => {
    if (paused || !timed) return;
    const t = setInterval(() => setElapsed((e) => e + 100), 100);
    return () => clearInterval(t);
  }, [paused, timed, gi, ii]);
  useEffect(() => {
    if (timed && elapsed >= duration) go(1);
  }, [elapsed, duration, go, timed]);
  if (!g || !item) return null;
  const pct = timed ? Math.min(1, elapsed / duration) : videoPct;
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {item.kind === 'TEXT' ? (
          <View style={[StyleSheet.absoluteFill, s.textCard, { backgroundColor: item.background ?? colors.pitch }]}>
            <Text style={s.textCardText}>{item.text}</Text>
          </View>
        ) : item.kind === 'PHOTO' ? (
          <Image source={{ uri: newsImageUrl(item.mediaUrl) ?? '' }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        ) : video?.type === 'youtube' ? (
          <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <Image source={{ uri: video.thumbUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={2} />
            <Button variant="gold" icon="logo-youtube" title="Watch on YouTube" onPress={() => Linking.openURL(video.url)} />
          </View>
        ) : video ? (
          <StatusVideo key={item.id} url={video.url} onEnd={() => go(1)} onProgress={setVideoPct} />
        ) : null}
        <Pressable style={s.tapLeft} onPress={() => go(-1)} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} accessibilityLabel="Previous" />
        <Pressable style={s.tapRight} onPress={() => go(1)} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} accessibilityLabel="Next" />
        <View style={[s.viewerTop, { top: insets.top + 8 }]} pointerEvents="box-none">
          <View style={s.bars}>
            {g.items.map((x, j) => (
              <View key={x.id} style={s.bar}>
                <View style={[s.barFill, { width: j < ii ? '100%' : j > ii ? '0%' : `${pct * 100}%` }]} />
              </View>
            ))}
          </View>
          <View style={s.viewerHeader}>
            <View style={s.viewerAvatar}>
              <GroupAvatar g={g} size={36} />
            </View>
            <Text style={s.viewerName}>
              {g.name} <Text style={{ fontWeight: '400', color: 'rgba(255,255,255,.65)' }}>· {timeAgo(item.createdAt)}</Text>
            </Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close">
              <Ionicons name="close" size={28} color={colors.white} />
            </Pressable>
          </View>
        </View>
        {(item.kind !== 'TEXT' && item.text) || item.linkUrl ? (
          <View style={[s.viewerBottom, { paddingBottom: insets.bottom + 20 }]}>
            {item.kind !== 'TEXT' && item.text ? <Text style={s.caption}>{item.text}</Text> : null}
            {item.linkUrl ? (
              <Button
                variant="gold"
                title={/^https?:\/\//.test(item.linkUrl) ? 'Open link' : 'Read more'}
                onPress={() => {
                  const l = item.linkUrl!;
                  onClose();
                  if (/^https?:\/\//.test(l)) Linking.openURL(l);
                  else openArticle(l.replace(/^\/?news\//, ''));
                }}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

// ---------- Hero slider ----------

/** Big picture slider: the top stories, swipe or wait, with dots underneath. */
export function HeroSlider({ items }: { items: NewsSummary[] }) {
  const { width } = useWindowDimensions();
  const w = width - 32;
  const ref = useRef<{ scrollTo: (o: { x: number; animated?: boolean }) => void } | null>(null);
  const [i, setI] = useState(0);
  const touching = useRef(false);
  const n = items.length;
  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => {
      if (touching.current) return;
      setI((cur) => {
        const next = (cur + 1) % n;
        ref.current?.scrollTo({ x: next * (w + 12), animated: true });
        return next;
      });
    }, 6000);
    return () => clearInterval(t);
  }, [n, w]);
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => setI(Math.round(e.nativeEvent.contentOffset.x / (w + 12)));
  if (!n) return null;
  return (
    <View style={{ gap: 10 }}>
      <ScrollView
        ref={ref as never}
        horizontal
        pagingEnabled={false}
        snapToInterval={w + 12}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}
        onScrollBeginDrag={() => (touching.current = true)}
        onScrollEndDrag={() => (touching.current = false)}
        onMomentumScrollEnd={onEnd}
      >
        {items.map((a) => (
          <Pressable key={a.id} onPress={() => openArticle(a.slug)} style={[s.slide, { width: w, height: w * 0.78 }]}>
            <NewsCover a={a} label={false} />
            {a.videoUrl ? (
              <View style={s.videoTag}>
                <Ionicons name="play" size={12} color={colors.white} />
                <Text style={{ color: colors.white, fontSize: 11, fontWeight: '800' }}>Video</Text>
              </View>
            ) : null}
            <View style={s.slideFade}>
              <Text style={s.kicker}>
                {a.category}
                {a.sourceUrl ? <Text style={{ color: 'rgba(255,255,255,.6)' }}> · {sourceSite(a.sourceUrl)}</Text> : null}
              </Text>
              <Text style={s.slideTitle} numberOfLines={3}>
                {a.title}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {n > 1 ? (
        <View style={s.dots}>
          {items.map((a, j) => (
            <View key={a.id} style={[s.dot, j === i && s.dotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ---------- Cards and sections ----------

export function NewsCard({ a, width }: { a: NewsSummary; width?: number }) {
  return (
    <Pressable onPress={() => openArticle(a.slug)} style={({ pressed }) => [s.card, width ? { width } : { flex: 1 }, pressed && { opacity: 0.85 }]}>
      <View style={s.cardImage}>
        <NewsCover a={a} label={false} />
        {a.videoUrl ? (
          <View style={s.cardPlay}>
            <Ionicons name="play" size={14} color={colors.ink} />
          </View>
        ) : null}
      </View>
      <View style={{ padding: 10, gap: 2 }}>
        <Text style={s.cardKicker}>{a.category}</Text>
        <Text style={s.cardTitle} numberOfLines={3}>
          {a.title}
        </Text>
        <Text style={s.cardMeta}>{timeAgo(a.publishedAt)}</Text>
      </View>
    </Pressable>
  );
}

export function CardStrip({ items }: { items: NewsSummary[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
      {items.map((a) => (
        <NewsCard key={a.id} a={a} width={220} />
      ))}
    </ScrollView>
  );
}

export function HubSection({ title, kicker, action, onAction, children, dark }: { title: string; kicker?: string; action?: string; onAction?: () => void; children: ReactNode; dark?: boolean }) {
  return (
    <View style={[{ gap: 10 }, dark && s.dark]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          {kicker ? <Text style={[s.sectionKicker, dark && { color: colors.gold }]}>{kicker.toUpperCase()}</Text> : null}
          <Text style={[s.sectionTitle, dark && { color: colors.white }]}>{title}</Text>
        </View>
        {onAction ? (
          <Pressable onPress={onAction} hitSlop={8}>
            <Text style={{ color: dark ? colors.gold : colors.pitch, fontWeight: '700', fontSize: 13 }}>{action ?? 'See all'}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function HubEmpty({ children }: { children: ReactNode }) {
  return (
    <View style={s.empty}>
      <Text style={s.emptyText}>{children}</Text>
    </View>
  );
}

/** Video card: picture or YouTube thumbnail with a play button. */
export function VideoCard({ a, width, big }: { a: NewsSummary; width?: number; big?: boolean }) {
  const v = parseVideoUrl(a.videoUrl);
  const thumb = newsImageUrl(a.coverImageUrl) ?? (v?.type === 'youtube' ? v.thumbUrl : null);
  return (
    <Pressable onPress={() => openArticle(a.slug)} style={[{ gap: 6 }, width ? { width } : null]}>
      <View style={s.videoThumb}>
        {thumb ? <Image source={{ uri: thumb }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <NewsCover a={a} label={false} />}
        <View style={[s.play, big && { width: 52, height: 52, borderRadius: 26 }]}>
          <Ionicons name="play" size={big ? 24 : 16} color={colors.ink} />
        </View>
      </View>
      <Text style={[s.cardTitle, big && { fontSize: 17 }]} numberOfLines={2}>
        {a.title}
      </Text>
    </Pressable>
  );
}

/** Article video: YouTube opens in the YouTube app; files play right here. */
export function ArticleVideo({ url, poster }: { url: string; poster?: string | null }) {
  const v = parseVideoUrl(url);
  if (!v) return null;
  if (v.type === 'youtube')
    return (
      <Pressable onPress={() => Linking.openURL(v.url)} style={s.articleVideo} accessibilityLabel="Watch on YouTube">
        <Image source={{ uri: newsImageUrl(poster) ?? v.thumbUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={[s.play, { width: 60, height: 60, borderRadius: 30 }]}>
          <Ionicons name="play" size={28} color={colors.ink} />
        </View>
      </Pressable>
    );
  return <FileVideo url={v.url} />;
}
function FileVideo({ url }: { url: string }) {
  const player = useVideoPlayer(url);
  return (
    <View style={s.articleVideo}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />
    </View>
  );
}

// ---------- Links in articles ----------

export function useArticleLinker() {
  const clubs = useClubs();
  const players = usePlayers();
  const index = useMemo(() => buildEntityIndex(clubs.data ?? [], players.data?.players ?? []), [clubs.data, players.data]);
  return useCallback(
    (text: string, used: Set<string>) =>
      linkText(text, index, used).map((seg, i) =>
        seg.link ? (
          <Text key={i} onPress={() => router.push(targetPath(seg.link!) as never)} style={[s.link, seg.link.kind === 'rule' && { color: '#C9661A' }]} accessibilityRole="link">
            {seg.text}
          </Text>
        ) : (
          seg.text
        ),
      ),
    [index],
  );
}

// ---------- Partners and fame ----------

const FUFA_LOGO = require('../../assets/brand/fufa.png');

export function PartnersStrip() {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {PARTNERS.map((p) => (
        <Pressable key={p.id} onPress={() => Linking.openURL(p.url)} style={s.partner}>
          <View style={{ height: 56, justifyContent: 'center' }}>
            {p.id === 'startimes' ? (
              <Text style={{ fontSize: 17, fontWeight: '900', color: colors.gold }}>
                Star<Text style={{ color: colors.pitch }}>Times</Text>
              </Text>
            ) : (
              <Image source={p.id === 'fufa' ? FUFA_LOGO : LEAGUE_LOGO} style={{ width: 52, height: 52 }} resizeMode="contain" />
            )}
          </View>
          <Text style={s.partnerRole}>{p.role.toUpperCase()}</Text>
          <Text style={s.partnerName} numberOfLines={2}>
            {p.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function FameCard({ title, name, detail, club, link }: { title: string; name: string; detail: string; club?: { shortName: string; primaryColor: string; secondaryColor: string } | null; link?: LinkTarget | null }) {
  return (
    <Pressable onPress={link ? () => router.push(targetPath(link) as never) : undefined} style={s.fame}>
      <Text style={s.fameTitle}>{title.toUpperCase()}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
        {club ? <ClubCrest club={club} size={28} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={s.fameName} numberOfLines={2}>
            {name}
          </Text>
          <Text style={s.fameDetail}>{detail}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  providerLabel: { fontSize: 8, fontWeight: '700', letterSpacing: 1.6, color: 'rgba(255,255,255,.6)' },
  providerDiamond: { width: 9, height: 9, borderRadius: 2, backgroundColor: colors.gold, transform: [{ rotate: '45deg' }] },
  providerName: { color: colors.white, fontSize: 13, fontWeight: '900', letterSpacing: 1.2 },
  circleWrap: { width: 76, alignItems: 'center', gap: 6 },
  ring: { borderRadius: 999, padding: 3, backgroundColor: colors.gold },
  ringSeen: { backgroundColor: 'rgba(10,31,60,.15)' },
  circle: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 3, borderColor: colors.paper },
  circleLabel: { fontSize: 12, fontWeight: '800', color: colors.ink, textAlign: 'center', lineHeight: 15 },
  textCard: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  textCardText: { color: colors.white, fontSize: 30, fontWeight: '900', textAlign: 'center', lineHeight: 37 },
  tapLeft: { position: 'absolute', top: 110, bottom: 180, left: 0, width: '33%' },
  tapRight: { position: 'absolute', top: 110, bottom: 180, right: 0, width: '67%' },
  viewerTop: { position: 'absolute', left: 12, right: 12, gap: 12 },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,.3)', overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.white },
  viewerHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  viewerAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  viewerName: { flex: 1, color: colors.white, fontWeight: '800', fontSize: 14 },
  viewerBottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, gap: 12, backgroundColor: 'rgba(0,0,0,.45)' },
  caption: { color: colors.white, fontSize: 16, fontWeight: '600' },
  slide: { borderRadius: 24, overflow: 'hidden', backgroundColor: colors.ink, justifyContent: 'flex-end' },
  slideFade: { backgroundColor: 'rgba(10,31,60,.78)', padding: 16, paddingTop: 12 },
  slideTitle: { color: colors.white, fontSize: 22, fontWeight: '900', lineHeight: 27, marginTop: 3 },
  kicker: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  videoTag: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,.6)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(10,31,60,.2)' },
  dotOn: { width: 20, backgroundColor: colors.gold },
  card: { backgroundColor: colors.white, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  cardImage: { aspectRatio: 16 / 10, backgroundColor: colors.ink },
  cardPlay: { position: 'absolute', left: 8, bottom: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  cardKicker: { fontSize: 10, fontWeight: '800', color: colors.pitch, letterSpacing: 0.6, textTransform: 'uppercase' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink, lineHeight: 18 },
  cardMeta: { fontSize: 11, color: colors.muted, marginTop: 2 },
  sectionKicker: { fontSize: 10, fontWeight: '800', color: colors.pitch, letterSpacing: 1.6 },
  sectionTitle: { fontSize: 20, fontWeight: '900', color: colors.ink, letterSpacing: -0.3 },
  dark: { backgroundColor: colors.ink, marginHorizontal: -16, paddingHorizontal: 16, paddingVertical: 20 },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(10,31,60,.18)', borderRadius: 16, padding: 18, backgroundColor: 'rgba(255,255,255,.6)' },
  emptyText: { fontSize: 13, color: colors.muted, textAlign: 'center', lineHeight: 18 },
  videoThumb: { aspectRatio: 16 / 9, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.ink },
  play: { position: 'absolute', left: 10, bottom: 10, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  articleVideo: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  link: { color: colors.pitch, fontWeight: '700', textDecorationLine: 'underline' },
  partner: { flex: 1, alignItems: 'center', gap: 4, backgroundColor: colors.white, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.line },
  partnerRole: { fontSize: 9, fontWeight: '800', color: colors.muted, letterSpacing: 0.8 },
  partnerName: { fontSize: 12, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  fame: { width: '48%', flexGrow: 1, backgroundColor: 'rgba(255,255,255,.08)', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,.1)' },
  fameTitle: { fontSize: 9, fontWeight: '800', color: colors.gold, letterSpacing: 1.4 },
  fameName: { color: colors.white, fontSize: 15, fontWeight: '900', lineHeight: 18 },
  fameDetail: { color: 'rgba(255,255,255,.6)', fontSize: 12 },
});
