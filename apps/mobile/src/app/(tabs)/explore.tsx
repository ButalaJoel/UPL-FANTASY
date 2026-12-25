import { colors, price, searchPlayers, useClubs, usePlayers } from '@kiwanja/client';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ClubCrest } from '@/components/brand';
import { TeamVoteCard } from '@/components/TeamVoteCard';
import { PotwVote } from '@/components/PotwVote';
import { Card, Ionicons, inputStyle, Screen, type, type IconName } from '@/components/ui';

const SHORTCUTS: { icon: IconName; label: string; to: string }[] = [
  { icon: 'podium-outline', label: 'League table', to: '/fixtures?view=table' },
  { icon: 'stats-chart-outline', label: 'Player stats', to: '/fixtures?view=stats' },
  { icon: 'pricetags-outline', label: 'Player prices', to: '/players' },
  { icon: 'analytics-outline', label: 'How our data works', to: '/data' },
];

/** Explore: search every player and club, browse the clubs, and jump to tables and stats. */
export default function Explore() {
  const [q, setQ] = useState('');
  const clubs = useClubs();
  const players = usePlayers();
  const needle = q.trim().toLowerCase();
  const clubHits = needle ? (clubs.data ?? []).filter((c) => `${c.name} ${c.shortName}`.toLowerCase().includes(needle)) : [];
  const playerHits = needle.length >= 2 ? searchPlayers(players.data?.players ?? [], q).slice(0, 15) : [];
  return (
    <Screen>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search players and clubs" placeholderTextColor={colors.muted} style={[inputStyle, styles.input]} autoCorrect={false} clearButtonMode="while-editing" />
      </View>

      {needle ? (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {clubHits.map((c) => (
            <Pressable key={c.id} onPress={() => router.push(`/club/${c.id}`)} style={styles.row}>
              <ClubCrest club={c} size={30} />
              <Text style={[type.h3, { flex: 1 }]}>{c.name}</Text>
              <Text style={type.small}>Club</Text>
            </Pressable>
          ))}
          {playerHits.map((p) => (
            <Pressable key={p.id} onPress={() => router.push(`/player/${p.id}`)} style={styles.row}>
              <ClubCrest club={p.club} size={30} />
              <View style={{ flex: 1 }}>
                <Text style={type.h3} numberOfLines={1}>
                  {p.firstName} {p.lastName}
                </Text>
                <Text style={type.small}>
                  {p.club.shortName} · {p.position} · {price(p.price)}
                </Text>
              </View>
              <Text style={type.small}>Player</Text>
            </Pressable>
          ))}
          {!clubHits.length && !playerHits.length ? <Text style={[type.small, { padding: 20, textAlign: 'center' }]}>{needle.length < 2 ? 'Keep typing…' : `Nothing found for "${q}".`}</Text> : null}
        </Card>
      ) : (
        <>
          <View style={styles.shortcuts}>
            {SHORTCUTS.map((s) => (
              <Pressable key={s.to} onPress={() => router.push(s.to as never)} style={({ pressed }) => [styles.shortcut, pressed && { opacity: 0.7 }]}>
                <Ionicons name={s.icon} size={20} color={colors.pitch} />
                <Text style={[type.h3, { fontSize: 14 }]}>{s.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={type.h2}>Clubs</Text>
          <View style={styles.grid}>
            {(clubs.data ?? []).map((c) => (
              <Pressable key={c.id} onPress={() => router.push(`/club/${c.id}`)} style={({ pressed }) => [styles.club, pressed && { opacity: 0.7 }]}>
                <ClubCrest club={c} size={40} />
                <Text style={styles.clubName} numberOfLines={2}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>
          <TeamVoteCard />
          <PotwVote />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderRadius: 14, paddingLeft: 12, borderWidth: 1, borderColor: colors.line },
  input: { flex: 1, borderWidth: 0, backgroundColor: 'transparent', paddingLeft: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shortcut: { width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.line },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  club: { width: '31%', flexGrow: 1, alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 6, borderWidth: 1, borderColor: colors.line },
  clubName: { fontSize: 11, fontWeight: '700', color: colors.ink, textAlign: 'center' },
});
