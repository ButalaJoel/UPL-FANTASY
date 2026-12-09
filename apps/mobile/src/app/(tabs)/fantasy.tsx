import { colors, dateTime, price, useAuth, useGameweeks, useLeaders, useMeta, useMyTeam, useOverall } from '@kiwanja/client';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import type React from 'react';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar, ClubCrest } from '@/components/brand';
import { Countdown } from '@/components/Countdown';
import { LeaguesView } from '@/components/fantasy/LeaguesView';
import { MyTeamView } from '@/components/fantasy/MyTeamView';
import { Button, Card, Ionicons, Screen, SectionTitle, Segmented, Stat, StatGrid, type, type IconName } from '@/components/ui';

type FantasyView = 'overview' | 'team' | 'leagues';

/** Fantasy tab: one place for the game, with Overview, My Team and Leagues along the top. */
export default function Fantasy() {
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<FantasyView>((params.view as FantasyView) ?? 'overview');
  useEffect(() => {
    if (params.view) setView(params.view as FantasyView);
  }, [params.view]);
  const seg = (
    <Segmented
      value={view}
      onChange={setView}
      options={[
        { value: 'overview', label: 'Overview' },
        { value: 'team', label: 'My Team' },
        { value: 'leagues', label: 'Leagues' },
      ]}
    />
  );
  return (
    <>
      {view !== 'team' && <Stack.Screen options={{ headerTitle: 'Fantasy', headerRight: () => null }} />}
      {view === 'team' ? <MyTeamView seg={seg} /> : view === 'leagues' ? <LeaguesView seg={seg} /> : <Overview seg={seg} onTeam={() => setView('team')} onLeagues={() => setView('leagues')} />}
    </>
  );
}

function Shortcut({ icon, label, hint, onPress }: { icon: IconName; label: string; hint: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.shortcut, pressed && { opacity: 0.7 }]}>
      <View style={styles.shortcutIcon}>
        <Ionicons name={icon} size={20} color={colors.pitch} />
      </View>
      <Text style={type.h3}>{label}</Text>
      <Text style={type.small} numberOfLines={1}>
        {hint}
      </Text>
    </Pressable>
  );
}

function Overview({ seg, onTeam, onLeagues }: { seg: React.ReactNode; onTeam: () => void; onLeagues: () => void }) {
  const { user } = useAuth();
  const meta = useMeta();
  const gws = useGameweeks();
  const mine = useMyTeam(!!user);
  const board = useOverall(5);
  const leaders = useLeaders();
  const current = meta.data?.currentGameweek;
  const next = meta.data?.nextGameweek;
  const gwInfo = gws.data?.find((g) => g.id === current?.id);
  const refresh = () => {
    meta.refetch();
    board.refetch();
    leaders.refetch();
    if (user) mine.refetch();
  };
  return (
    <Screen onRefresh={refresh} refreshing={meta.isRefetching}>
      {seg}
      <View style={styles.hero}>
        <View style={styles.stripeA} />
        <View style={styles.stripeB} />
        <Text style={styles.kicker}>UPL Fantasy · {meta.data?.season.name}</Text>
        <Text style={styles.heroTitle}>Pick 15 UPL players.{'\n'}Score from every match.</Text>
        {next && (
          <View style={styles.deadline}>
            <Text style={styles.deadlineLabel}>{next.name} deadline</Text>
            <Countdown to={next.deadlineAt} style={styles.deadlineValue} />
            <Text style={styles.deadlineDate}>{dateTime(next.deadlineAt)}</Text>
          </View>
        )}
        {!user ? (
          <Button variant="gold" title="Sign in to play" icon="log-in-outline" onPress={() => router.push('/login')} />
        ) : mine.data && !mine.data.team ? (
          <Button variant="gold" title="Pick your squad" icon="arrow-forward" onPress={() => router.push('/create-team')} />
        ) : (
          <Button variant="gold" title="Go to My Team" icon="shirt-outline" onPress={onTeam} />
        )}
      </View>

      {mine.data?.team && (
        <StatGrid>
          <Stat accent label={`${current?.name ?? 'Gameweek'} points`} value={mine.data.live?.score?.net ?? 0} hint={mine.data.live?.score ? `${mine.data.live.score.confirmed} confirmed` : 'Line-up not locked yet'} />
          <Stat label="Total points" value={mine.data.team.totalPoints} hint={mine.data.team.name} />
          <Stat label="Overall rank" value={mine.data.rank ? `#${mine.data.rank}` : '-'} />
          <Stat label="Avg / highest" value={`${gwInfo?.averagePoints ?? 0} / ${gwInfo?.highestPoints ?? 0}`} hint={current?.name} />
        </StatGrid>
      )}

      <View style={styles.shortcuts}>
        <Shortcut icon="swap-horizontal" label="Transfers" hint="Buy and sell" onPress={() => router.push(user ? '/transfers' : '/login')} />
        <Shortcut icon="pricetags-outline" label="Prices" hint="Form and value" onPress={() => router.push('/players')} />
        <Shortcut icon="stats-chart-outline" label="History" hint="Your gameweeks" onPress={() => router.push(user ? '/history' : '/login')} />
      </View>

      <Card>
        <SectionTitle action="Leagues" onAction={onLeagues}>
          Overall leaders
        </SectionTitle>
        {board.data?.rows.map((r) => (
          <Pressable key={r.teamId} onPress={() => router.push(`/team/${r.teamId}`)} style={styles.row}>
            <Text style={styles.rank}>{r.rank}</Text>
            <Avatar name={r.manager.displayName} color={r.manager.avatarColor} size={30} />
            <View style={{ flex: 1 }}>
              <Text style={type.h3} numberOfLines={1}>
                {r.teamName}
              </Text>
              <Text style={type.small}>{r.manager.displayName}</Text>
            </View>
            <Text style={styles.points}>{r.totalPoints}</Text>
          </Pressable>
        ))}
      </Card>

      <Card>
        <SectionTitle action="All players" onAction={() => router.push('/players')}>
          Top fantasy players
        </SectionTitle>
        {leaders.data?.points.slice(0, 5).map((p) => (
          <Pressable key={p.id} onPress={() => router.push(`/player/${p.id}`)} style={styles.row}>
            <ClubCrest club={p.club} size={26} />
            <View style={{ flex: 1 }}>
              <Text style={type.h3} numberOfLines={1}>
                {p.firstName} {p.lastName}
              </Text>
              <Text style={type.small}>
                {p.position} · {price(p.price)}
              </Text>
            </View>
            <Text style={styles.points}>{p.stats.totalPoints}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.ink, borderRadius: 24, padding: 18, gap: 12, overflow: 'hidden' },
  stripeA: { position: 'absolute', right: -40, top: -20, width: 26, height: 260, backgroundColor: colors.gold, transform: [{ rotate: '25deg' }] },
  stripeB: { position: 'absolute', right: -6, top: -20, width: 40, height: 260, backgroundColor: colors.pitch, transform: [{ rotate: '25deg' }] },
  kicker: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase' },
  heroTitle: { color: colors.white, fontSize: 24, fontWeight: '800', lineHeight: 29, letterSpacing: -0.4, marginRight: 40 },
  deadline: { backgroundColor: 'rgba(255,255,255,.08)', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,.14)' },
  deadlineLabel: { color: 'rgba(255,255,255,.65)', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  deadlineValue: { color: colors.white, fontSize: 28, fontWeight: '800', marginTop: 2 },
  deadlineDate: { color: 'rgba(255,255,255,.6)', fontSize: 12 },
  shortcuts: { flexDirection: 'row', gap: 10 },
  shortcut: { flex: 1, backgroundColor: colors.white, borderRadius: 16, padding: 12, gap: 4, borderWidth: 1, borderColor: colors.line },
  shortcutIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.pitchLight, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  rank: { width: 20, textAlign: 'center', fontWeight: '800', color: colors.muted },
  points: { fontSize: 17, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
});
