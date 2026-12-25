import { colors, DEVICE_STORAGE, LEGAL, type LegalSection } from '@kiwanja/client';
import { router } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

/** Draft banner, policy sections and the device-storage list, shared by the Privacy and Cookie screens. */
export function DraftNote() {
  return (
    <View style={styles.draft}>
      <Text style={{ fontSize: 12, color: colors.ink }}>
        <Text style={{ fontWeight: '800' }}>{LEGAL.status}.</Text> Last updated {LEGAL.updated}.
      </Text>
    </View>
  );
}

export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <>
      {sections.map((s) => (
        <View key={s.id} style={styles.card}>
          <Text style={styles.h}>{s.heading}</Text>
          {s.paragraphs?.map((p) => (
            <Text key={p} style={styles.p}>{p}</Text>
          ))}
          {s.bullets?.map((b) => (
            <Text key={b} style={styles.p}>•  {b}</Text>
          ))}
          {s.email ? (
            <Text accessibilityRole="link" onPress={() => Linking.openURL(`mailto:${s.email}`)} style={[styles.p, { color: colors.pitch, fontWeight: '700' }]}>{s.email}</Text>
          ) : null}
        </View>
      ))}
    </>
  );
}

export function StorageList() {
  return (
    <View style={styles.card}>
      <Text style={styles.h}>Everything we keep on your device</Text>
      {DEVICE_STORAGE.map((s) => (
        <View key={s.name} style={styles.item}>
          <Text style={{ fontFamily: 'monospace', fontSize: 12, color: colors.ink, fontWeight: '700' }}>{s.name}</Text>
          <Text style={{ fontSize: 11, color: colors.pitch, fontWeight: '800' }}>{s.kind.toUpperCase()} · {s.where} · {s.lasts}</Text>
          <Text style={styles.p}>{s.purpose}</Text>
        </View>
      ))}
      <Text style={{ fontSize: 12, color: colors.muted }}>Cookies used: none.</Text>
    </View>
  );
}

export function PolicyTabs({ current }: { current: 'privacy' | 'cookies' | 'privacy-settings' }) {
  const tabs = [
    { key: 'privacy', label: 'Privacy Policy' },
    { key: 'cookies', label: 'Cookie Policy' },
    { key: 'privacy-settings', label: 'Settings' },
  ] as const;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {tabs.map((t) => (
        <Pressable key={t.key} onPress={() => t.key !== current && router.replace(`/${t.key}` as never)} style={[styles.tab, t.key === current && { backgroundColor: colors.ink }]}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: t.key === current ? colors.white : colors.ink }}>{t.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const legalStyles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 18, padding: 16, gap: 8, borderWidth: 1, borderColor: colors.line },
  h: { fontSize: 17, fontWeight: '800', color: colors.ink },
  p: { fontSize: 14, color: 'rgba(10,31,60,.8)', lineHeight: 20 },
});

const styles = StyleSheet.create({
  ...legalStyles,
  draft: { backgroundColor: colors.goldLight, borderColor: colors.gold, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  item: { gap: 2, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  tab: { backgroundColor: colors.faint, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
});
