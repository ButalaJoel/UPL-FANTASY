import { buildRuleSections, colors, useMeta } from '@kiwanja/client';
import { useLocalSearchParams } from 'expo-router';
import { useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Loading } from '@/components/ui';

/** "How to play": the fantasy rules in plain words, from the live game settings. Articles link here. */
export default function Rules() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const meta = useMeta();
  const insets = useSafeAreaInsets();
  const scroll = useRef<{ scrollTo: (o: { y: number }) => void } | null>(null);
  const offsets = useRef<Record<string, number>>({});
  if (!meta.data) return <Loading />;
  return (
    <ScrollView ref={scroll as never} style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 24 }}>
      <Text style={{ color: colors.muted, fontSize: 13 }}>UPL Fantasy rules in plain words. They follow the game&apos;s live settings.</Text>
      {buildRuleSections(meta.data.rules).map((s) => (
        <View
          key={s.id}
          style={[styles.card, s.id === section && styles.on]}
          onLayout={(e) => {
            offsets.current[s.id] = e.nativeEvent.layout.y;
            if (s.id === section) setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 12) }), 50);
          }}
        >
          <Text style={styles.h}>{s.title}</Text>
          {s.lines.map((l) => (
            <Text key={l} style={styles.li}>
              •  {l}
            </Text>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 18, padding: 16, gap: 6, borderWidth: 1, borderColor: colors.line },
  on: { borderColor: colors.gold, borderWidth: 2 },
  h: { fontSize: 17, fontWeight: '800', color: colors.ink, marginBottom: 2 },
  li: { fontSize: 14, color: 'rgba(10,31,60,.8)', lineHeight: 20 },
});
