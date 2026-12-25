import { clubLinks, colors, type ClubLinkKind } from '@kiwanja/client';
import type { ComponentProps } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@/components/ui';

const ICONS: Record<ClubLinkKind, ComponentProps<typeof Ionicons>['name'] | null> = {
  website: 'globe-outline',
  facebook: 'logo-facebook',
  x: null, // its name is its logo
  instagram: 'logo-instagram',
  tiktok: 'logo-tiktok',
  youtube: 'logo-youtube',
  whatsapp: 'logo-whatsapp',
};

/** The club's official website and social accounts. Shows nothing when none are confirmed. */
export function ClubLinks({ clubName }: { clubName: string }) {
  const links = clubLinks(clubName);
  if (!links.length) return null;
  return (
    <View style={styles.row}>
      {links.map((l) => {
        const icon = ICONS[l.kind];
        return (
          <Pressable key={l.kind} accessibilityRole="link" accessibilityLabel={`${clubName} on ${l.label}`} onPress={() => Linking.openURL(l.url)} style={styles.pill}>
            {icon && <Ionicons name={icon} size={16} color={colors.ink} />}
            <Text style={styles.label}>{l.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  label: { fontSize: 13, fontWeight: '700', color: colors.ink },
});
