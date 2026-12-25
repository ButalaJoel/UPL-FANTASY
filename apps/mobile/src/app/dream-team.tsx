/** Dream Team history: the best eleven of each gameweek and of the season, and who is picked most often. */
import { colors, dreamWeek, playerShortName, useDreamTeams } from '@kiwanja/client';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ClubCrest } from '@/components/brand';
import { DreamEleven } from '@/components/fantasy/DreamEleven';
import { Card, Empty, ErrorView, Ionicons, Loading, Row, Screen, SectionTitle, Segmented, type } from '@/components/ui';

export default function DreamTeamScreen() {
  const { data, isLoading, error, refetch, isRefetching } = useDreamTeams();
  const [view, setView] = useState<'week' | 'season'>('week');
  const [gw, setGw] = useState<number | null>(null);
  if (isLoading) return <Loading />;
  if (error || !data) return <Screen><ErrorView error={error} onRetry={refetch} /></Screen>;
  const { week, previous, next } = dreamWeek(data.weeks, gw);
  const xi = view === 'week' ? week : data.overall;
  if (!week || !xi)
    return (
      <Screen onRefresh={refetch} refreshing={isRefetching}>
        <Empty title="No Dream Team yet">The best eleven appears once the first fantasy gameweek has points.</Empty>
      </Screen>
    );
  const arrow = (to: number | null, icon: 'chevron-back' | 'chevron-forward', label: string) => (
    <Pressable disabled={to == null} onPress={() => setGw(to)} style={[styles.arrow, to == null && { opacity: 0.3 }]} accessibilityLabel={label}>
      <Ionicons name={icon} size={20} color={colors.ink} />
    </Pressable>
  );
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Segmented value={view} onChange={setView} options={[{ value: 'week', label: 'By gameweek' }, { value: 'season', label: 'Season' }]} />
      <Row>
        {view === 'week' && arrow(previous, 'chevron-back', 'Previous gameweek')}
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={type.h2}>{view === 'week' ? week.name : `${data.season.name} so far`}</Text>
          <Text style={type.small}>
            {xi.formation} · {xi.total} points{view === 'week' && week.status !== 'LOCKED' ? ' · not final yet' : ''}
          </Text>
        </View>
        {view === 'week' && arrow(next, 'chevron-forward', 'Next gameweek')}
      </Row>
      <DreamEleven xi={xi} starLabel={view === 'week' ? 'Star of the week' : 'Top scorer of the season'} />
      <Card>
        <SectionTitle>Every gameweek</SectionTitle>
        {[...data.weeks].reverse().map((w) => (
          <Pressable
            key={w.number}
            onPress={() => {
              setView('week');
              setGw(w.number);
            }}
            style={[styles.row, view === 'week' && w.number === week.number && { backgroundColor: colors.pitchLight }]}
          >
            <Text style={[type.h3, { width: 48 }]}>GW{w.number}</Text>
            <Ionicons name="star" size={14} color={colors.gold} />
            <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>
              {playerShortName(w.star.player)} <Text style={type.small}>{w.star.points}</Text>
            </Text>
            <Text style={styles.num}>{w.total} pts</Text>
          </Pressable>
        ))}
      </Card>
      <Card>
        <SectionTitle>Most Dream Team places</SectionTitle>
        {data.appearances.map((a) => (
          <Pressable key={a.player.id} onPress={() => router.push(`/player/${a.player.id}`)} style={styles.row}>
            <ClubCrest club={a.player.club} size={24} />
            <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>
              {a.player.firstName} {a.player.lastName}
            </Text>
            <Text style={type.small}>{a.points} pts</Text>
            <Text style={[styles.num, { width: 34, textAlign: 'right' }]}>{a.times}×</Text>
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 4, borderRadius: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  num: { fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
});
