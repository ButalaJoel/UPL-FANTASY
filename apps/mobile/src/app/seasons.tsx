/** Past seasons: my record, and the champions, cup winners and Dream Team of each finished season. */
import { colors, noPastSeasons, useAuth, usePastSeasons, type PastSeason } from '@kiwanja/client';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/brand';
import { DreamEleven } from '@/components/fantasy/DreamEleven';
import { Button, Card, Empty, ErrorView, Ionicons, Loading, Screen, SectionTitle, type } from '@/components/ui';

function Season({ s }: { s: PastSeason }) {
  return (
    <>
      <Card>
        <Text style={type.h2}>{s.name}</Text>
        <Text style={[type.small, { marginBottom: 6 }]}>{s.managers.toLocaleString()} managers</Text>
        {s.podium.map((p) => (
          <View key={p.teamName + p.manager.displayName} style={styles.row}>
            <Text style={[styles.rank, p.rank === 1 && { color: colors.gold }]}>{p.rank}</Text>
            <Avatar name={p.manager.displayName} color={p.manager.avatarColor} size={34} />
            <View style={{ flex: 1 }}>
              <Text style={type.h3} numberOfLines={1}>
                {p.teamName}
              </Text>
              <Text style={type.small} numberOfLines={1}>
                {p.manager.displayName}
                {p.rank === 1 ? ' · champion' : ''}
              </Text>
            </View>
            <Text style={styles.num}>{p.points.toLocaleString()} pts</Text>
          </View>
        ))}
        {s.cups.map((c) => (
          <Pressable key={c.id} onPress={() => router.push(`/cup/${c.id}`)} style={styles.cup}>
            <Ionicons name="trophy" size={18} color={colors.gold} />
            <Text style={[type.body, { flex: 1 }]}>
              <Text style={{ fontWeight: '800' }}>{c.teamName}</Text> won the {c.name}
            </Text>
          </Pressable>
        ))}
      </Card>
      {s.dreamTeam ? (
        <>
          <Text style={type.h3}>
            {s.name} Dream Team · {s.dreamTeam.total} points
          </Text>
          <DreamEleven xi={s.dreamTeam} starLabel="Top scorer of the season" />
        </>
      ) : null}
    </>
  );
}

export default function PastSeasonsScreen() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch, isRefetching } = usePastSeasons();
  if (isLoading) return <Loading />;
  if (error || !data) return <Screen><ErrorView error={error} onRetry={refetch} /></Screen>;
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Card>
        <SectionTitle>Your seasons</SectionTitle>
        {data.mine.map((m) => (
          <View key={m.seasonId} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={type.h3}>{m.season}</Text>
              <Text style={type.small} numberOfLines={1}>
                {m.teamName}
                {m.finished ? '' : ' · in progress'}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.num}>{m.points.toLocaleString()} pts</Text>
              <Text style={type.small}>
                {m.rank.toLocaleString()} of {m.managers.toLocaleString()}
              </Text>
            </View>
          </View>
        ))}
        {!data.mine.length && (
          <View style={{ gap: 10 }}>
            <Text style={type.small}>{user ? 'Pick your squad to start your record.' : 'Sign in to see your record.'}</Text>
            <Button small title={user ? 'Pick your squad' : 'Sign in'} onPress={() => router.push(user ? '/create-team' : '/login')} />
          </View>
        )}
      </Card>
      {data.seasons.length ? (
        data.seasons.map((s) => <Season key={s.id} s={s} />)
      ) : (
        <Card>
          <Empty title="No finished seasons yet" icon="trophy-outline">
            {noPastSeasons(data.current)}
          </Empty>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rank: { width: 22, textAlign: 'center', fontSize: 17, fontWeight: '900', color: colors.muted },
  num: { fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  cup: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.goldLight, borderRadius: 14, padding: 12, marginTop: 10 },
});
