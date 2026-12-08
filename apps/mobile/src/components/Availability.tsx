import { availabilityLevel, availabilityText, chanceOf, type Availability } from '@kiwanja/core';
import { StyleSheet, Text, View } from 'react-native';

const RED = '#DC2626';
const AMBER = '#FBBF24';

/** FPL-style flag: amber for a doubt, red for out. Nothing when fit. */
export function AvailabilityFlag({ player }: { player: Availability }) {
  const level = availabilityLevel(player);
  if (level === 'none') return null;
  return (
    <View style={[styles.flag, { backgroundColor: level === 'red' ? RED : AMBER }]}>
      <Text style={[styles.flagText, { color: level === 'red' ? '#fff' : '#111' }]}>{level === 'red' ? '!' : `${chanceOf(player)}%`}</Text>
    </View>
  );
}

/** The news banner on a player: status, note, chance of playing and expected return. */
export function AvailabilityBanner({ player }: { player: Availability }) {
  const text = availabilityText(player);
  if (!text) return null;
  const level = availabilityLevel(player);
  return (
    <View style={[styles.banner, { backgroundColor: level === 'red' ? RED : level === 'amber' ? AMBER : 'rgba(255,255,255,.18)' }]}>
      <Text style={{ color: level === 'amber' ? '#111' : '#fff', fontWeight: '600', fontSize: 13 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flag: { borderRadius: 4, paddingHorizontal: 4, minWidth: 18, height: 16, alignItems: 'center', justifyContent: 'center' },
  flagText: { fontSize: 10, fontWeight: '800' },
  banner: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, marginTop: 6 },
});
