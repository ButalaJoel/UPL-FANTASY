import { BRAND, colors, ONBOARDING_SLIDES } from '@kiwanja/client';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Dimensions, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogoMark } from '@/components/brand';
import { Ionicons, type IconName } from '@/components/ui';
import { markOnboarded } from '@/lib/onboarding';

const { width } = Dimensions.get('window');

/** First-launch welcome slides: swipe through, then Join, Sign in or Come back later. */
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const list = useRef<FlatList>(null);
  useEffect(() => {
    const t = setInterval(() => {
      setI((n) => {
        const next = (n + 1) % ONBOARDING_SLIDES.length;
        list.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 4500);
    return () => clearInterval(t);
  }, []);
  const go = async (to?: '/register' | '/login') => {
    await markOnboarded();
    router.back();
    if (to) setTimeout(() => router.push(to), 50);
  };
  return (
    <View style={[styles.root, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.glowA} />
      <View style={styles.glowB} />
      <View style={styles.brand}>
        <LogoMark size={30} />
        <Text style={styles.wordmark}>{BRAND.wordmark}</Text>
      </View>
      <FlatList
        ref={list}
        data={ONBOARDING_SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.key}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        renderItem={({ item }) => (
          <View style={{ width, paddingHorizontal: 28, justifyContent: 'center', alignItems: 'center' }}>
            <View style={styles.art}>
              <View style={styles.circle}>
                <Ionicons name={item.icon as IconName} size={72} color={colors.gold} />
              </View>
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.body}>{item.body}</Text>
          </View>
        )}
      />
      <View style={styles.dots}>
        {ONBOARDING_SLIDES.map((s, n) => (
          <View key={s.key} style={[styles.dot, n === i && styles.dotOn]} />
        ))}
      </View>
      <View style={{ paddingHorizontal: 28, gap: 12 }}>
        <Pressable style={[styles.btn, { backgroundColor: colors.white }]} onPress={() => go('/register')}>
          <Text style={[styles.btnText, { color: colors.ink }]}>Join {BRAND.name}</Text>
        </Pressable>
        <Pressable style={[styles.btn, { borderWidth: 1, borderColor: 'rgba(255,255,255,.6)' }]} onPress={() => go('/login')}>
          <Text style={styles.btnText}>Sign in</Text>
        </Pressable>
        <Pressable onPress={() => go()} style={{ paddingVertical: 8 }}>
          <Text style={[styles.btnText, { color: 'rgba(255,255,255,.7)', fontWeight: '600' }]}>Come back later</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ink, overflow: 'hidden' },
  glowA: { position: 'absolute', bottom: -120, left: -80, width: 320, height: 320, borderRadius: 160, backgroundColor: 'rgba(14,124,102,.45)' },
  glowB: { position: 'absolute', bottom: -140, right: -60, width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(242,183,5,.22)' },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  wordmark: { color: colors.white, fontWeight: '900', fontSize: 18 },
  art: { width: '100%', aspectRatio: 4 / 3, borderRadius: 28, backgroundColor: colors.pitch, borderWidth: 2, borderColor: 'rgba(242,183,5,.5)', alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  circle: { padding: 28, borderRadius: 999, backgroundColor: 'rgba(11,26,20,.4)', borderWidth: 1, borderColor: 'rgba(255,255,255,.2)' },
  title: { color: colors.white, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  body: { color: 'rgba(255,255,255,.75)', fontSize: 15, textAlign: 'center', marginTop: 8, lineHeight: 21 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginVertical: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,.3)' },
  dotOn: { width: 22, backgroundColor: colors.gold },
  btn: { borderRadius: 999, paddingVertical: 15, alignItems: 'center' },
  btnText: { color: colors.white, fontWeight: '800', fontSize: 15, textAlign: 'center' },
});
