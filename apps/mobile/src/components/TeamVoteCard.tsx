import { colors, useTeamPoll } from '@kiwanja/client';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from './ui';

/** Way in to the Team of the Week vote, next to the other polls. */
export function TeamVoteCard() {
  const { data: p } = useTeamPoll();
  if (!p) return null;
  return (
    <Pressable onPress={() => router.push('/team-of-the-week')} style={({ pressed }) => [s.card, pressed && { opacity: 0.9 }]} accessibilityRole="button">
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.sub}>{p.gameweek.name}</Text>
        <Text style={s.title}>{p.myTeam ? 'See the fans’ Team of the Week' : 'Pick your Team of the Week'}</Text>
        <Text style={s.sub}>{p.totalVotes ? `${p.totalVotes} ${p.totalVotes === 1 ? 'fan has' : 'fans have'} voted` : 'Be the first to vote'}</Text>
      </View>
      <Ionicons name="chevron-forward" size={22} color={colors.white} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.grass, borderRadius: 24, padding: 18 },
  title: { color: colors.white, fontSize: 20, fontWeight: '900' },
  sub: { color: 'rgba(255,255,255,.85)', fontSize: 13, fontWeight: '600' },
});
