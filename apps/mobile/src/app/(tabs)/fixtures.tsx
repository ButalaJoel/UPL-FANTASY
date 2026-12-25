import type React from 'react';
import { colors, dateTime, dayLabel, shareTable, useAuth, useFixtures, useGameweeks, useMeta, useSeasonStats, useTable, type Fixture, type SeasonStatsRow } from '@kiwanja/client';
import { POSITIONS, type Position } from '@kiwanja/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ClubCrest } from '@/components/brand';
import { CompetitionBar, LeagueTable } from '@/components/Season';
import { FixtureRow } from '@/components/FixtureRow';
import { ShareButton } from '@/components/ShareButton';
import { Button, Card, Empty, Ionicons, inputStyle, Loading, Screen, Segmented, type } from '@/components/ui';

type View_ = 'fixtures' | 'table' | 'stats';

/** Season tab: fixtures and results, the UPL table and official player stats. */
export default function Season() {
  const params = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>((params.view as View_) ?? 'fixtures');
  useEffect(() => {
    if (params.view) setView(params.view as View_);
  }, [params.view]);
  const seg = (
    <>
      <CompetitionBar />
      <Segmented
      value={view}
      onChange={setView}
      options={[
        { value: 'fixtures', label: 'Fixtures' },
        { value: 'table', label: 'Table' },
        { value: 'stats', label: 'Stats' },
      ]}
    />
    </>
  );
  if (view === 'table') return <TableView seg={seg} />;
  if (view === 'stats') return <StatsView seg={seg} />;
  return <Fixtures seg={seg} />;
}

function TableView({ seg }: { seg: React.ReactNode }) {
  const { data, isLoading, refetch, isRefetching } = useTable();
  const { user } = useAuth();
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      {seg}
      {isLoading || !data ? (
        <Loading />
      ) : (
        <Card style={{ paddingHorizontal: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginLeft: 8, marginBottom: 6 }}>
            <Text style={type.label}>StarTimes UPL {data.season}</Text>
            <ShareButton item={shareTable(data.season)} />
          </View>
          <LeagueTable rows={data.rows} highlight={user?.favouriteClubId} showForm />
        </Card>
      )}
      <Text style={type.small}>Gold: league leader. Red: relegation places. Tap a club for its page.</Text>
    </Screen>
  );
}

type SortKey = 'goals' | 'assists' | 'yellowCards' | 'redCards' | 'appearances';
const SORTS: { value: SortKey; label: string }[] = [
  { value: 'goals', label: 'Goals' },
  { value: 'assists', label: 'Assists' },
  { value: 'appearances', label: 'Apps' },
  { value: 'yellowCards', label: 'Yellows' },
  { value: 'redCards', label: 'Reds' },
];
const PAGE = 20;

function StatsView({ seg }: { seg: React.ReactNode }) {
  const { data, isLoading, refetch, isRefetching } = useSeasonStats();
  const [pos, setPos] = useState<Position | 'ALL'>('ALL');
  const [sort, setSort] = useState<SortKey>('goals');
  const [page, setPage] = useState(0);
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data ?? [])
      .filter((r) => (pos === 'ALL' || r.position === pos) && (!needle || `${r.firstName} ${r.lastName} ${r.club.name}`.toLowerCase().includes(needle)))
      .sort((a, b) => (b.seasonStats[sort] ?? 0) - (a.seasonStats[sort] ?? 0) || b.seasonStats.appearances - a.seasonStats.appearances);
  }, [data, pos, sort, q]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      {seg}
      <Segmented value={pos} onChange={(v) => { setPos(v); setPage(0); }} options={[{ value: 'ALL', label: 'All' }, ...POSITIONS.map((p) => ({ value: p, label: p }))]} />
      <Segmented value={sort} onChange={(v) => { setSort(v); setPage(0); }} options={SORTS} />
      <TextInput value={q} onChangeText={(t) => { setQ(t); setPage(0); }} placeholder="Search player or club" placeholderTextColor={colors.muted} style={inputStyle} />
      {isLoading ? (
        <Loading />
      ) : (
        <Card style={{ paddingVertical: 6 }}>
          {shown.map((r: SeasonStatsRow, i) => (
            <Pressable key={r.id} onPress={() => router.push(`/player/${r.id}`)} style={styles.statRow}>
              <Text style={{ width: 24, color: colors.muted, fontSize: 12 }}>{page * PAGE + i + 1}</Text>
              <ClubCrest club={r.club} size={22} />
              <View style={{ flex: 1 }}>
                <Text style={type.h3} numberOfLines={1}>
                  {r.firstName} {r.lastName}
                </Text>
                <Text style={type.small} numberOfLines={1}>
                  {r.club.name} · {r.position} · {r.seasonStats.appearances} apps
                </Text>
              </View>
              <Text style={styles.statValue}>{r.seasonStats[sort] ?? 0}</Text>
            </Pressable>
          ))}
          {!shown.length && <Empty title="No players found" />}
        </Card>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Button small variant="ghost" title="Previous" disabled={page === 0} onPress={() => setPage(page - 1)} />
        <Text style={type.small}>
          Page {page + 1} of {pages}
        </Text>
        <Button small variant="ghost" title="Next" disabled={page >= pages - 1} onPress={() => setPage(page + 1)} />
      </View>
      <Text style={type.small}>Official 2026/27 totals from the UPL player list, topped up by our analysts.</Text>
    </Screen>
  );
}

function Fixtures({ seg }: { seg: React.ReactNode }) {
  const meta = useMeta();
  const gws = useGameweeks();
  const [gw, setGw] = useState<number>(meta.data?.currentGameweek?.number ?? 1);
  useEffect(() => {
    if (meta.data?.currentGameweek) setGw(meta.data.currentGameweek.number);
  }, [meta.data?.currentGameweek?.number]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, isLoading, refetch, isRefetching } = useFixtures(gw);
  const info = gws.data?.find((g) => g.number === gw);
  const max = gws.data?.length ?? 1;
  const byDay = new Map<string, Fixture[]>();
  for (const f of data ?? []) {
    const k = new Date(f.kickoffAt).toDateString();
    byDay.set(k, [...(byDay.get(k) ?? []), f]);
  }
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      {seg}
      <View style={styles.switcher}>
        <Pressable disabled={gw <= 1} onPress={() => setGw(gw - 1)} hitSlop={10} accessibilityLabel="Previous gameweek" style={gw <= 1 && { opacity: 0.3 }}>
          <Ionicons name="chevron-back" size={22} color={colors.white} />
        </Pressable>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.gwName}>{info?.name ?? `Gameweek ${gw}`}</Text>
          {info && (
            <Text style={styles.gwSub}>
              Deadline {dateTime(info.deadlineAt)} · {info.status.toLowerCase()}
            </Text>
          )}
        </View>
        <Pressable disabled={gw >= max} onPress={() => setGw(gw + 1)} hitSlop={10} accessibilityLabel="Next gameweek" style={gw >= max && { opacity: 0.3 }}>
          <Ionicons name="chevron-forward" size={22} color={colors.white} />
        </Pressable>
      </View>
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
        <Empty title="No fixtures in this gameweek" />
      ) : (
        [...byDay.entries()].map(([day, list]) => (
          <Card key={day} style={{ paddingVertical: 8 }}>
            <Text style={[type.label, { marginLeft: 4, marginTop: 4 }]}>{dayLabel(day)}</Text>
            {list.map((f) => (
              <FixtureRow key={f.id} f={f} />
            ))}
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  statValue: { fontSize: 18, fontWeight: '800', color: colors.ink, minWidth: 28, textAlign: 'right', fontVariant: ['tabular-nums'] },
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.ink, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  gwName: { color: colors.white, fontWeight: '800', fontSize: 16 },
  gwSub: { color: 'rgba(255,255,255,.6)', fontSize: 11, marginTop: 2 },
});
