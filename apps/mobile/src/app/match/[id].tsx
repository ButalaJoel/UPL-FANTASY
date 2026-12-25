import {
  BRAND, colors, countdown, dateTime, defaultMatchTab, describeEvent, emptyMatchNote, EVENT_ICON, goalsAndAssists, isFinished, isLive, lineupMarks, matchLineup, matchScorers, matchStatRows, matchStatusLabel, matchTimeline, playerName, playerOfTheMatch,
  resultFor, shareMatch, shortName, time, unverifiedCount, useMatch, useMatchClock, useMatchContext, useMatchRoom, type Club, type Fixture, type LineupPlayer, type MatchStateResponse, type MatchTab,
} from '@kiwanja/client';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ClubCrest } from '@/components/brand';
import { FixtureRow } from '@/components/FixtureRow';
import { NewsRow } from '@/components/News';
import { Pitch } from '@/components/Pitch';
import { FormPills, LeagueTable } from '@/components/Season';
import { ShareButton } from '@/components/ShareButton';
import { Card, Empty, ErrorView, Ionicons, Loading, OriginChip, Row, Screen, SectionTitle, Segmented, StatusChip, type } from '@/components/ui';

const SIDES = ['HOME', 'AWAY'] as const;

export default function MatchCentre() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useMatchRoom(id);
  const { data, isLoading, error, refetch, isRefetching } = useMatch(id);
  const clock = useMatchClock(data);
  const [picked, setTab] = useState<MatchTab | null>(null);
  if (isLoading) return <Loading />;
  if (error || !data) return <Screen><ErrorView error={error} onRetry={refetch} /></Screen>;
  const f = data.fixture;
  const live = isLive(f.status);
  const started = live || isFinished(f.status);
  const tab = picked ?? defaultMatchTab(f.status);
  const pending = unverifiedCount(data.events);
  const scorers = matchScorers(data.events);
  // useMatchClock re-renders every second, which also ticks this countdown.
  const toKickoff = f.status === 'SCHEDULED' ? countdown(f.kickoffAt) : null;
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: `${f.homeClub.shortName} v ${f.awayClub.shortName}`, headerRight: () => <ShareButton item={shareMatch(f)} light compact /> }} />
      <View style={styles.header}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.meta} numberOfLines={1}>
            {f.gameweek?.name}
          </Text>
          <OriginChip origin={f.origin} />
        </Row>
        <View style={styles.scoreRow}>
          <TeamHead club={f.homeClub} />
          <View style={{ alignItems: 'center' }}>
            <Text style={[styles.score, !started && { fontSize: 30 }]}>
              {started ? (
                <>
                  {f.homeScore} <Text style={{ color: 'rgba(255,255,255,.4)' }}>-</Text> {f.awayScore}
                </>
              ) : (
                time(f.kickoffAt)
              )}
            </Text>
            <View style={[styles.status, live && { backgroundColor: colors.clay }]}>
              <Text style={styles.statusText}>{f.status === 'FIRST_HALF' || f.status === 'SECOND_HALF' ? `● ${clock.label}` : toKickoff ?? matchStatusLabel(f.status)}</Text>
            </View>
          </View>
          <TeamHead club={f.awayClub} />
        </View>
        {scorers.HOME.length || scorers.AWAY.length ? (
          <View style={{ flexDirection: 'row', gap: 24 }}>
            {SIDES.map((side) => (
              <View key={side} style={{ flex: 1 }}>
                {scorers[side].map((s) => (
                  <Text key={s.key} style={[styles.scorer, side === 'HOME' && { textAlign: 'right' }]}>
                    {s.icon === 'red' ? '🟥 ' : ''}
                    {s.text}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        ) : null}
        <Text style={styles.source}>
          {dateTime(f.kickoffAt)}
          {f.venue ? ` · ${f.venue}` : ''}
          {pending > 0 ? `\n${pending} ${pending === 1 ? 'event is' : 'events are'} waiting for a second check` : ''}
        </Text>
      </View>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'timeline', label: 'Timeline' },
          { value: 'lineups', label: 'Line-ups' },
          { value: 'stats', label: 'Stats' },
          { value: 'points', label: 'Points' },
        ]}
      />
      {tab === 'overview' && <Overview data={data} />}
      {tab === 'timeline' && <Timeline data={data} />}
      {tab === 'lineups' && <Lineups data={data} />}
      {tab === 'stats' && <TeamStats data={data} />}
      {tab === 'points' && <Points data={data} />}
    </Screen>
  );
}

function TeamHead({ club }: { club: Club }) {
  return (
    <Pressable onPress={() => router.push(`/club/${club.id}`)} style={styles.team} accessibilityRole="link" accessibilityLabel={club.name}>
      <ClubCrest club={club} size={52} />
      <Text style={styles.teamName} numberOfLines={2}>
        {club.name}
      </Text>
    </Pressable>
  );
}

function FormRow({ club, form }: { club: Club; form: Fixture[] }) {
  return (
    <Row style={{ paddingVertical: 6 }}>
      <ClubCrest club={club} size={26} />
      <Text style={[type.h3, { flex: 1 }]} numberOfLines={1}>
        {club.name}
      </Text>
      <FormPills form={form.map((m) => resultFor(m, club.id))} size={24} />
    </Row>
  );
}

function Overview({ data }: { data: MatchStateResponse }) {
  const f = data.fixture;
  const { data: context, isLoading, error, refetch } = useMatchContext(f.id);
  const motm = playerOfTheMatch(data.events);
  if (isLoading) return <Loading />;
  if (error || !context) return <ErrorView error={error} onRetry={refetch} />;
  const rows = [context.home.standing, context.away.standing].filter((r) => r != null).sort((a, b) => a.position - b.position);
  const watch = [...context.home.toWatch.map((p) => ({ p, club: f.homeClub })), ...context.away.toWatch.map((p) => ({ p, club: f.awayClub }))];
  return (
    <>
      {motm ? (
        <Card onPress={() => router.push(`/player/${motm.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Ionicons name="star" size={28} color={colors.gold} />
          <View>
            <Text style={type.small}>Player of the match</Text>
            <Text style={type.h2}>{playerName(motm)}</Text>
          </View>
        </Card>
      ) : null}
      <Card>
        <SectionTitle>Form before this match</SectionTitle>
        <FormRow club={f.homeClub} form={context.home.form} />
        <FormRow club={f.awayClub} form={context.away.form} />
      </Card>
      <Card>
        <SectionTitle>In the table now</SectionTitle>
        <LeagueTable rows={rows} size={context.clubs} />
      </Card>
      <Card>
        <SectionTitle>Earlier meetings</SectionTitle>
        {context.headToHead.length ? context.headToHead.map((m) => <FixtureRow key={m.id} f={m} />) : <Text style={type.small}>No earlier meetings in our records.</Text>}
      </Card>
      <Card>
        <SectionTitle>Players to watch</SectionTitle>
        {watch.length ? (
          watch.map(({ p, club }) => (
            <Pressable key={p.id} onPress={() => router.push(`/player/${p.id}`)} style={styles.watchRow}>
              <ClubCrest club={club} size={24} />
              <Text style={[type.h3, { flex: 1 }]} numberOfLines={1}>
                {playerName(p)}
              </Text>
              <Text style={type.small}>
                {goalsAndAssists(p)}
              </Text>
            </Pressable>
          ))
        ) : (
          <Text style={type.small}>No goals or assists recorded for either squad this season.</Text>
        )}
      </Card>
      {context.news.length ? (
        <Card>
          <SectionTitle>Club news</SectionTitle>
          {context.news.map((a) => (
            <NewsRow key={a.id} a={a} />
          ))}
        </Card>
      ) : null}
    </>
  );
}

function Timeline({ data }: { data: MatchStateResponse }) {
  const events = matchTimeline(data.events);
  if (!events.length) return <Empty title="No events">{emptyMatchNote(data.fixture.status)}</Empty>;
  return (
    <Card style={{ paddingVertical: 8, paddingHorizontal: 10 }}>
      {events.map((e) => {
        const d = describeEvent(e);
        const away = e.side === 'AWAY';
        if (d.kind === 'period')
          return (
            <View key={e.id} style={styles.period}>
              <Text style={{ fontWeight: '800', textTransform: 'capitalize', color: colors.muted }}>{d.main}</Text>
            </View>
          );
        return (
          <View key={e.id} style={[styles.event, away && { flexDirection: 'row-reverse' }, !!e.score && { backgroundColor: colors.goldLight }]}>
            <Text style={styles.minute}>{e.minute}'</Text>
            <Text style={{ fontSize: 18 }}>{EVENT_ICON[e.code] ?? '•'}</Text>
            <View style={{ flex: 1, alignItems: away ? 'flex-end' : 'flex-start' }}>
              <Text style={[type.h3, d.kind === 'sub' && { color: colors.winDark }]}>{d.main}</Text>
              {d.detail ? <Text style={[type.small, d.kind === 'sub' && { color: colors.clay }]}>{d.detail}</Text> : null}
            </View>
            {e.score ? (
              <View style={styles.running}>
                <Text style={styles.runningText}>{e.score}</Text>
              </View>
            ) : null}
            {e.status !== 'VERIFIED' ? <StatusChip status={e.status} /> : null}
          </View>
        );
      })}
    </Card>
  );
}

function PlayerLine({ p }: { p: LineupPlayer }) {
  return (
    <Pressable onPress={() => router.push(`/player/${p.id}`)} style={styles.lineupRow}>
      <Text style={styles.shirtNo}>{p.number ?? ''}</Text>
      <Text style={styles.pos}>{p.player.position}</Text>
      <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>
        {playerName(p.player)}
      </Text>
      <Text style={type.small}>{lineupMarks(p)}</Text>
    </Pressable>
  );
}

function Lineups({ data }: { data: MatchStateResponse }) {
  const f = data.fixture;
  const [side, setSide] = useState<'HOME' | 'AWAY'>('HOME');
  if (!data.squad.length) return <Empty title="No line-ups">{isFinished(f.status) ? emptyMatchNote(f.status) : 'Line-ups usually arrive about an hour before kick-off.'}</Empty>;
  const club = side === 'HOME' ? f.homeClub : f.awayClub;
  const l = matchLineup(data, side);
  return (
    <>
      <Segmented value={side} onChange={setSide} options={[{ value: 'HOME', label: f.homeClub.name }, { value: 'AWAY', label: f.awayClub.name }]} />
      {l.formation ? (
        <>
          <Text style={type.h2}>{l.formation}</Text>
          <Pitch starters={l.starters.map((p) => ({ key: p.id, position: p.player.position, name: shortName(p.player), club, caption: lineupMarks(p) || (p.number != null ? `#${p.number}` : p.player.position) }))} onSelect={(id) => router.push(`/player/${id}`)} />
        </>
      ) : (
        <Card>{l.starters.length ? l.starters.map((p) => <PlayerLine key={p.id} p={p} />) : <Text style={type.small}>Line-up not in yet.</Text>}</Card>
      )}
      {l.bench.length ? (
        <Card>
          <SectionTitle>Substitutes</SectionTitle>
          {l.bench.map((p) => (
            <PlayerLine key={p.id} p={p} />
          ))}
        </Card>
      ) : null}
    </>
  );
}

function TeamStats({ data }: { data: MatchStateResponse }) {
  const f = data.fixture;
  const rows = matchStatRows(data);
  if (!rows.length) return <Empty title="No stats">{emptyMatchNote(f.status)}</Empty>;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
        <ClubCrest club={f.homeClub} size={28} />
        <ClubCrest club={f.awayClub} size={28} />
      </Row>
      {rows.map((r) => (
        <View key={r.key} style={{ paddingVertical: 7 }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
            <Text style={styles.statNum}>{r.home}</Text>
            <Text style={type.body}>{r.label}</Text>
            <Text style={styles.statNum}>{r.away}</Text>
          </Row>
          <View style={styles.barTrack}>
            <View style={[styles.bar, { flex: r.homeShare, backgroundColor: f.homeClub.primaryColor }]} />
            <View style={[styles.bar, { flex: 1 - r.homeShare, backgroundColor: f.awayClub.primaryColor }]} />
          </View>
        </View>
      ))}
      <Text style={[type.small, { marginTop: 8 }]}>Collected by {BRAND.analysts}. Possession is not collected yet.</Text>
    </Card>
  );
}

function Points({ data }: { data: MatchStateResponse }) {
  if (!data.points.length) return <Empty title="No fantasy points">{emptyMatchNote(data.fixture.status)}</Empty>;
  return (
    <Card style={{ paddingVertical: 6 }}>
      {data.points.map((p) => (
        <Pressable key={p.playerId} onPress={() => router.push(`/player/${p.playerId}`)} style={styles.pointsRow}>
          <View style={{ flex: 1 }}>
            <Text style={type.h3}>
              {shortName(p.player)} <Text style={type.small}>{p.minutes}'</Text>
            </Text>
            <Text style={type.small} numberOfLines={2}>
              {p.provisionalBreakdown.map((l) => `${l.label} ${l.points > 0 ? '+' : ''}${l.points}`).join(' · ')}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.statNum}>{p.provisionalPoints}</Text>
            {p.confirmedPoints !== p.provisionalPoints && <Text style={{ fontSize: 11, color: colors.pitch }}>{p.confirmedPoints}✓</Text>}
          </View>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.ink, borderRadius: 24, padding: 16, gap: 12 },
  meta: { color: 'rgba(255,255,255,.7)', fontSize: 13, flex: 1 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  team: { flex: 1, alignItems: 'center', gap: 6 },
  teamName: { color: colors.white, fontWeight: '800', fontSize: 13, textAlign: 'center' },
  score: { color: colors.white, fontSize: 44, fontWeight: '900', fontVariant: ['tabular-nums'] },
  status: { marginTop: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,.12)' },
  statusText: { color: colors.white, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  scorer: { color: 'rgba(255,255,255,.85)', fontSize: 13, lineHeight: 19 },
  source: { color: 'rgba(255,255,255,.7)', fontSize: 12, textAlign: 'center', lineHeight: 17 },
  watchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  period: { alignItems: 'center', backgroundColor: colors.faint, borderRadius: 10, paddingVertical: 6, marginVertical: 4 },
  event: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 12 },
  minute: { width: 34, textAlign: 'center', fontWeight: '800', color: colors.muted, fontVariant: ['tabular-nums'] },
  running: { backgroundColor: colors.ink, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  runningText: { color: colors.white, fontWeight: '800', fontSize: 13, fontVariant: ['tabular-nums'] },
  lineupRow: { flexDirection: 'row', gap: 8, minHeight: 40, alignItems: 'center' },
  shirtNo: { width: 22, textAlign: 'right', color: colors.muted, fontSize: 12, fontVariant: ['tabular-nums'] },
  pos: { width: 32, color: colors.muted, fontSize: 11, fontWeight: '700' },
  statNum: { fontWeight: '800', fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  barTrack: { flexDirection: 'row', height: 8, gap: 3 },
  bar: { borderRadius: 4, borderWidth: 1, borderColor: 'rgba(10,31,60,.15)' },
  pointsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
});
