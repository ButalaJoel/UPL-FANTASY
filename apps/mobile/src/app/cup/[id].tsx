/** A knockout cup: my run, the bracket to the final, and every tie round by round. */
import { colors, CUP_RULES, cupBracket, cupRun, cupStatusLabel, useCup, type CupRound, type CupSide, type CupTieView } from '@kiwanja/client';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ErrorView, Ionicons, Loading, Row, Screen, SectionTitle, type } from '@/components/ui';

const PAGE = 20;

function Side({ s, small }: { s: CupSide; small?: boolean }) {
  return (
    <Pressable disabled={!s.teamId} onPress={() => router.push(`/team/${s.teamId}`)} style={[styles.side, small && { height: 34 }, s.mine && { backgroundColor: colors.goldLight }]}>
      <Text style={styles.seed}>{s.seed ?? ''}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[type.body, small && { fontSize: 13 }, s.outcome === 'won' && { fontWeight: '800' }, (s.outcome === 'lost' || !s.teamId) && { color: colors.muted }]} numberOfLines={1}>
          {s.name}
        </Text>
        {!small && s.manager ? (
          <Text style={type.small} numberOfLines={1}>
            {s.manager}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.score, s.outcome === 'lost' && { color: colors.muted }]}>{s.score ?? ''}</Text>
    </Pressable>
  );
}

function Tie({ t, small }: { t: CupTieView; small?: boolean }) {
  return (
    <View style={[styles.tie, t.mine && { borderColor: colors.gold }, !t.drawn && { borderStyle: 'dashed' }]}>
      <Side s={t.sides[0]} small={small} />
      <View style={styles.rule} />
      <Side s={t.sides[1]} small={small} />
    </View>
  );
}

/** The last sixteen onwards: earlier rounds are too tall for one picture. */
function Bracket({ rounds }: { rounds: CupRound[] }) {
  return (
    <Card style={{ paddingHorizontal: 0 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingHorizontal: 12 }}>
        {rounds
          .filter((r) => r.ties.length <= 8)
          .map((r) => (
            <View key={r.round} style={{ width: 184 }}>
              <Text style={type.h3}>{r.name}</Text>
              <Text style={[type.small, { marginBottom: 8 }]}>Gameweek {r.gameweekNumber}</Text>
              <View style={{ flex: 1, justifyContent: 'space-around', gap: 10 }}>
                {r.ties.map((t) => (
                  <Tie key={t.key} t={t} small />
                ))}
              </View>
            </View>
          ))}
      </ScrollView>
    </Card>
  );
}

function RoundTies({ r }: { r: CupRound }) {
  const [limit, setLimit] = useState(PAGE);
  const ties = [...r.ties].sort((a, b) => Number(b.mine) - Number(a.mine));
  return (
    <>
      <Text style={type.small}>
        Gameweek {r.gameweekNumber}
        {r.ties.some((t) => t.live) ? ' · live scores' : r.drawn ? '' : ' · drawn when the round before is decided'}
      </Text>
      {ties.slice(0, limit).map((t) => (
        <Tie key={t.key} t={t} />
      ))}
      {ties.length > limit && <Button variant="ghost" title="Show more ties" onPress={() => setLimit(limit + PAGE * 2)} />}
    </>
  );
}

export default function CupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch, isRefetching } = useCup(id);
  const [tab, setTab] = useState<string | null>(null);
  if (isLoading) return <Loading />;
  if (error || !data) return <Screen><ErrorView error={error} onRetry={refetch} /></Screen>;
  const rounds = cupBracket(data);
  const run = cupRun(data, rounds);
  const latest = [...rounds].reverse().find((r) => r.drawn);
  const value = tab ?? (latest && latest.ties.length > 8 ? String(latest.round) : 'bracket');
  const round = rounds.find((r) => String(r.round) === value);
  const winner = data.cup.winnerTeamId ? data.teams[data.cup.winnerTeamId] : null;
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: 'Cup' }} />
      <View style={styles.hero}>
        <View style={styles.heroBar} />
        <Row>
          <View style={styles.heroIcon}>
            <Ionicons name="trophy" size={22} color={colors.gold} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>{data.cup.name}</Text>
            <Text style={styles.heroSub}>
              {data.cup.league?.name ?? 'All teams'} · {Object.keys(data.teams).length} teams · {cupStatusLabel(data.cup)}
            </Text>
          </View>
        </Row>
        {winner && (
          <View style={styles.winner}>
            <Text style={type.h3}>Winner: {winner.name}</Text>
            <Text style={[type.small, { color: colors.ink }]}>{winner.user.displayName}</Text>
          </View>
        )}
      </View>
      {run && (
        <Card style={{ gap: 6 }}>
          <Text style={type.h2}>{run.title}</Text>
          <Text style={type.small}>{run.detail}</Text>
          {run.tie && <Tie t={run.tie} />}
        </Card>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {[{ value: 'bracket', label: 'Bracket' }, ...rounds.map((r) => ({ value: String(r.round), label: r.name }))].map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => setTab(o.value)} style={[styles.pill, on && { backgroundColor: colors.ink }]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Text style={{ fontWeight: '700', fontSize: 13, color: on ? colors.white : colors.ink }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {round ? <RoundTies key={round.round} r={round} /> : <Bracket rounds={rounds} />}
      <Card style={{ gap: 6 }}>
        <SectionTitle>How the cup works</SectionTitle>
        {CUP_RULES.map((r) => (
          <Text key={r} style={type.small}>
            • {r}
          </Text>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.ink, borderRadius: 22, padding: 16, overflow: 'hidden' },
  heroBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: colors.gold },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,.1)', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.white, fontSize: 20, fontWeight: '900' },
  heroSub: { color: 'rgba(255,255,255,.65)', fontSize: 12, marginTop: 2 },
  winner: { backgroundColor: colors.gold, borderRadius: 14, padding: 12, marginTop: 12 },
  pill: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.white },
  tie: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.white },
  side: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, minHeight: 34, paddingVertical: 4 },
  seed: { width: 18, textAlign: 'right', fontSize: 11, color: colors.muted, fontVariant: ['tabular-nums'] },
  score: { fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
});
