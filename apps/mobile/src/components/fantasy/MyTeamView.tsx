import type React from 'react';
import { colors, dateTime, price, useAuth, useGameweeks, useMeta, useMyTeam, useTeamView, type MyTeamResponse } from '@kiwanja/client';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Countdown } from '@/components/Countdown';
import { PickTeam, PointsView } from '@/components/TeamViews';
import { Button, Empty, ErrorView, Ionicons, Loading, Screen, Segmented, T } from '@/components/ui';

export function MyTeamView({ seg }: { seg?: React.ReactNode }) {
  const { user, loading } = useAuth();
  const meta = useMeta();
  const { data, isLoading, error, refetch, isRefetching } = useMyTeam(!!user);
  const [tab, setTab] = useState<'points' | 'pick'>('points');
  useEffect(() => {
    if (data && !data.live) setTab('pick');
  }, [data]);

  if (loading) return <Screen>{seg}<Loading /></Screen>;
  if (!user)
    return (
      <Screen>
      {seg}
        <Empty title="Sign in to manage your team" icon="shirt-outline">
          Pick 15 players, choose a captain and score points from every verified event.
        </Empty>
        <Button title="Sign in" onPress={() => router.push('/login')} />
        <Button variant="ghost" title="Create an account" onPress={() => router.push('/register')} />
      </Screen>
    );
  if (isLoading || !meta.data) return <Screen>{seg}<Loading /></Screen>;
  if (error) return <Screen>
      {seg}<ErrorView error={error} onRetry={refetch} /></Screen>;
  if (!data?.team)
    return (
      <Screen>
      {seg}
        <Empty title="You don't have a team yet" icon="people-outline">
          Build a 15-player squad within the {price(meta.data.rules.squad.budget)} budget.
        </Empty>
        <Button variant="gold" title="Pick your squad" icon="arrow-forward" onPress={() => router.push('/create-team')} />
      </Screen>
    );
  const t = data.team;
  const info = data.transfersInfo;
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      {seg}
      <Stack.Screen
        options={{
          headerTitle: t.name,
          headerRight: () => (
            <Pressable onPress={() => router.push('/transfers')} style={{ paddingHorizontal: 16, flexDirection: 'row', gap: 4, alignItems: 'center' }} accessibilityLabel="Transfers">
              <Ionicons name="swap-horizontal" size={20} color={colors.gold} />
              <T style={{ color: colors.gold, fontWeight: '800' }}>Transfers</T>
            </Pressable>
          ),
        }}
      />
      <View style={styles.hero}>
        <View style={styles.heroDecor} />
        <View style={[styles.heroDecor, { right: 6, opacity: 0.5 }]} />
        <T style={styles.eyebrow}>My team</T>
        <T style={styles.heroTitle}>{t.name}</T>
        <T style={styles.heroSub}>
          Overall rank #{data.rank} · {t.totalPoints} pts
        </T>
        <View style={styles.heroGrid}>
          <HeroStat label="Squad value" value={price(data.squadValue)} hint={`Bank ${price(t.bank)}`} />
          <HeroStat label="Free transfers" value={info.unlimited || info.freeHitActive ? '∞' : String(t.freeTransfers)} hint={info.freeHitActive ? 'Free Hit active' : info.unlimited ? 'Unlimited for now' : `then -${info.hitCost} pts`} />
        </View>
        {data.nextGameweek ? (
          <View style={styles.deadline}>
            <View style={{ flex: 1 }}>
              <T style={styles.eyebrow}>{data.nextGameweek.name} deadline</T>
              <T style={{ color: 'rgba(255,255,255,.7)', fontSize: 12 }}>{dateTime(data.nextGameweek.deadlineAt)}</T>
            </View>
            <Countdown to={data.nextGameweek.deadlineAt} style={{ color: colors.white, fontSize: 17, fontWeight: '800' }} />
          </View>
        ) : null}
        <Button style={{ marginTop: 10 }} small variant="gold" icon="swap-horizontal" title="Make transfers" onPress={() => router.push('/transfers')} />
      </View>
      {data.live ? (
        <Segmented
          value={tab}
          onChange={setTab}
          options={[{ value: 'points' as const, label: 'Points' }, { value: 'pick' as const, label: data.nextGameweek ? `Pick team · GW${data.nextGameweek.number}` : 'Pick team' }]}
        />
      ) : null}
      {tab === 'points' && data.live ? <MyPoints data={data} /> : <PickTeam data={data} />}
    </Screen>
  );
}

function HeroStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.heroStat}>
      <T style={styles.eyebrow}>{label}</T>
      <T style={{ color: colors.white, fontSize: 20, fontWeight: '800' }}>{value}</T>
      {hint ? <T style={{ color: 'rgba(255,255,255,.6)', fontSize: 11 }}>{hint}</T> : null}
    </View>
  );
}

/** Points with gameweek arrows: the current gameweek comes from /me, older ones from the team view. */
function MyPoints({ data }: { data: MyTeamResponse }) {
  const gws = useGameweeks();
  const current = data.currentGameweek!.number;
  const [gw, setGw] = useState(current);
  const start = (data.team as { startGameweek?: number }).startGameweek ?? 1;
  const played = (gws.data ?? []).filter((g) => g.status !== 'UPCOMING' && g.number >= start).map((g) => g.number);
  const older = useTeamView(gw !== current ? data.team!.id : undefined, gw);
  const view = gw === current ? data.live : older.data?.view ?? null;
  const prev = played.filter((n) => n < gw).pop();
  const next = played.find((n) => n > gw);
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.gwNav}>
        <Pressable disabled={prev == null} onPress={() => prev != null && setGw(prev)} hitSlop={10} accessibilityLabel="Previous gameweek" style={{ opacity: prev == null ? 0.3 : 1, padding: 6 }}>
          <Ionicons name="chevron-back" size={22} color={colors.white} />
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <T style={{ color: colors.white, fontSize: 17, fontWeight: '800' }}>Gameweek {gw}</T>
          {gw === current ? <T style={styles.eyebrow}>{data.currentGameweek?.status === 'FINISHED' ? 'Final' : 'Live'}</T> : null}
        </View>
        <Pressable disabled={next == null} onPress={() => next != null && setGw(next)} hitSlop={10} accessibilityLabel="Next gameweek" style={{ opacity: next == null ? 0.3 : 1, padding: 6 }}>
          <Ionicons name="chevron-forward" size={22} color={colors.white} />
        </Pressable>
      </View>
      {gw !== current && older.isLoading ? <Loading /> : view && view.picks.length ? <PointsView view={view} /> : <Empty title="No line-up for this gameweek" />}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.pitch, borderRadius: 24, padding: 18, overflow: 'hidden' },
  heroDecor: { position: 'absolute', right: 40, top: -50, width: 14, height: 120, borderRadius: 4, backgroundColor: colors.gold, transform: [{ rotate: '28deg' }] },
  eyebrow: { color: colors.gold, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  heroTitle: { color: colors.white, fontSize: 24, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,.7)', fontSize: 13 },
  heroGrid: { flexDirection: 'row', gap: 8, marginTop: 12 },
  heroStat: { flex: 1, backgroundColor: 'rgba(255,255,255,.12)', borderRadius: 14, padding: 10 },
  deadline: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.ink, borderRadius: 14, padding: 12, marginTop: 8 },
  gwNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.ink, borderRadius: 16, paddingHorizontal: 8, paddingVertical: 8 },
});
