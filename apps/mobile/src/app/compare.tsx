import { colors, comparePlayers, recentMatches, useFantasyHub, usePlayer, type CompareRow, type PlayerResponse } from '@kiwanja/client';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AvailabilityFlag } from '@/components/Availability';
import { ClubCrest, Shirt } from '@/components/brand';
import { FixturePills } from '@/components/MyTeamParts';
import { PlayerMarket } from '@/components/PlayerMarket';
import { Button, Card, Empty, ErrorView, Ionicons, Loading, Row, Screen, Sheet, type } from '@/components/ui';

type SideKey = 'a' | 'b';

/** Two players side by side: points, form, price, stats, next fixtures and last matches. */
export default function Compare() {
  const ids = useLocalSearchParams<{ a?: string; b?: string }>();
  const a = usePlayer(ids.a);
  const b = usePlayer(ids.b);
  const hub = useFantasyHub();
  const [choosing, setChoosing] = useState<SideKey | null>(null);
  const both = a.data && b.data ? [a.data, b.data] : null;
  const result = both ? comparePlayers(both[0], both[1]) : null;
  const other = choosing === 'a' ? b.data : a.data;
  const fixturesOf = (p: PlayerResponse) =>
    hub.data?.ticker.find((t) => t.club.id === p.player.clubId)?.fixtures.map((f) => ({ gameweek: f.gameweek, opponent: f.opponent?.shortName ?? '-', home: f.home, difficulty: f.difficulty }));

  return (
    <Screen>
      <ErrorView error={a.error ?? b.error} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <PlayerPanel data={a.data} loading={a.isLoading} onChange={() => setChoosing('a')} />
        <PlayerPanel data={b.data} loading={b.isLoading} onChange={() => setChoosing('b')} />
      </View>
      {both && result ? (
        <>
          <View style={styles.lead}>
            <Text style={styles.leadNum}>{result.lead.a}</Text>
            <Text style={styles.leadLabel}>Stats led</Text>
            <Text style={styles.leadNum}>{result.lead.b}</Text>
          </View>
          {result.sections.map((s) => (
            <Card key={s.title} style={{ paddingHorizontal: 12 }}>
              <Text style={[type.h2, { textAlign: 'center' }]}>{s.title}</Text>
              {s.note ? <Text style={[type.small, { textAlign: 'center', marginTop: 2 }]}>{s.note}</Text> : null}
              <View style={{ marginTop: 6 }}>
                {s.rows.map((r) => (
                  <StatRow key={r.key} row={r} />
                ))}
              </View>
            </Card>
          ))}
          <Card>
            <Text style={[type.h2, { textAlign: 'center', marginBottom: 8 }]}>Next fixtures</Text>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              {both.map((p, i) => (
                <View key={i} style={{ flex: 1, alignItems: i ? 'flex-end' : 'flex-start' }}>
                  <FixturePills fixtures={fixturesOf(p)} max={4} />
                </View>
              ))}
            </View>
          </Card>
          <Card>
            <Text style={[type.h2, { textAlign: 'center', marginBottom: 8 }]}>Last matches</Text>
            <View style={{ flexDirection: 'row', gap: 20 }}>
              {both.map((p, i) => (
                <View key={i} style={{ flex: 1, gap: 6 }}>
                  {recentMatches(p).map((m) => (
                    <Pressable key={m.fixtureId} onPress={() => router.push(`/match/${m.fixtureId}`)} style={[styles.recent, !m.played && { opacity: 0.5 }]}>
                      <Text style={type.small}>GW{m.gameweek}</Text>
                      <Text style={[type.body, { flex: 1, fontSize: 13 }]} numberOfLines={1}>
                        {m.opponent}
                      </Text>
                      <Text style={styles.recentPts}>{m.points}</Text>
                    </Pressable>
                  ))}
                  {!p.history.length ? <Text style={[type.small, { textAlign: 'center' }]}>No tracked matches yet.</Text> : null}
                </View>
              ))}
            </View>
          </Card>
        </>
      ) : !a.isLoading && !b.isLoading ? (
        <Empty title={ids.a || ids.b ? 'Choose one more player' : 'Choose two players'} icon="git-compare-outline">
          Tap a card above to pick from every UPL player.
        </Empty>
      ) : null}

      <Sheet open={!!choosing} onClose={() => setChoosing(null)} title="Choose a player" tall>
        <View style={{ flex: 1 }}>
          {choosing ? (
            <PlayerMarket
              initialPosition={other?.player.position}
              action={(p) => {
                const used = p.id === ids.a || p.id === ids.b;
                return (
                  <Button
                    small
                    style={{ width: 84 }}
                    title={used ? 'Chosen' : 'Choose'}
                    disabled={used}
                    onPress={() => {
                      router.setParams({ [choosing]: p.id });
                      setChoosing(null);
                    }}
                  />
                );
              }}
            />
          ) : null}
        </View>
      </Sheet>
    </Screen>
  );
}

function PlayerPanel({ data, loading, onChange }: { data?: PlayerResponse; loading: boolean; onChange: () => void }) {
  if (loading) return <View style={[styles.panel, { backgroundColor: colors.white }]}><Loading /></View>;
  if (!data)
    return (
      <Pressable onPress={onChange} style={[styles.panel, styles.emptyPanel]} accessibilityRole="button" accessibilityLabel="Choose a player">
        <Ionicons name="add" size={30} color={colors.muted} />
        <Text style={[type.h3, { color: colors.muted }]}>Choose a player</Text>
      </Pressable>
    );
  const p = data.player;
  return (
    <View style={[styles.panel, { backgroundColor: p.club.primaryColor }]}>
      <View style={styles.shade} />
      <View style={styles.shirt}>
        <Shirt primary={p.club.primaryColor} secondary={p.club.secondaryColor} gk={p.position === 'GK'} size={52} />
      </View>
      <Pressable onPress={() => router.push(`/player/${p.id}`)}>
        <Text style={styles.name} numberOfLines={2}>
          {p.firstName} {p.lastName}
        </Text>
      </Pressable>
      <Row style={{ gap: 5 }}>
        <ClubCrest club={p.club} size={16} />
        <Text style={styles.meta}>
          {p.club.shortName} · {p.position}
        </Text>
        <AvailabilityFlag player={p} />
      </Row>
      <Pressable onPress={onChange} style={styles.change} accessibilityRole="button">
        <Text style={{ color: colors.white, fontSize: 12, fontWeight: '800' }}>Change</Text>
      </Pressable>
    </View>
  );
}

function StatRow({ row: r }: { row: CompareRow }) {
  const cell = (side: SideKey) => (
    <View style={[styles.cell, r.better === side && { backgroundColor: colors.winLight }]} accessibilityLabel={r.better === side ? `${r[side]}, better` : r[side]}>
      <Text style={[styles.cellText, r.better === side && { color: colors.winDark }]}>{r[side]}</Text>
    </View>
  );
  return (
    <View style={styles.statRow}>
      {cell('a')}
      <Text style={[type.body, { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 13 }]}>{r.label}</Text>
      {cell('b')}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, minHeight: 190, borderRadius: 20, padding: 12, alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden' },
  emptyPanel: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10,31,60,.55)' },
  shirt: { zIndex: 1, backgroundColor: 'rgba(255,255,255,.14)', borderRadius: 16, padding: 8 },
  name: { color: colors.white, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  meta: { color: 'rgba(255,255,255,.75)', fontSize: 12 },
  change: { backgroundColor: 'rgba(255,255,255,.18)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  lead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.ink, borderRadius: 18, paddingHorizontal: 40, paddingVertical: 10 },
  leadNum: { color: colors.white, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  leadLabel: { color: colors.gold, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  statRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  cell: { minWidth: 62, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  cellText: { fontSize: 15, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  recentPts: { fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
});
