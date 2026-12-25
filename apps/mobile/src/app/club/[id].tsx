import { colors, dateTime, price, shareClub, time, useClub, type ClubLeader, type Fixture } from '@kiwanja/client';
import { POSITION_LABELS, POSITIONS } from '@kiwanja/core';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AvailabilityFlag } from '@/components/Availability';
import { ClubCrest, Shirt } from '@/components/brand';
import { ClubNews } from '@/components/ClubNews';
import { ClubLinks } from '@/components/ClubLinks';
import { FixtureRow } from '@/components/FixtureRow';
import { FollowButton, FormPills, LeagueTable } from '@/components/Season';
import { ShareButton } from '@/components/ShareButton';
import { Card, Empty, ErrorView, Ionicons, Loading, Row, Screen, SectionTitle, Segmented, Stat, StatGrid, type } from '@/components/ui';

type Tab = 'overview' | 'news' | 'matches' | 'squad' | 'stats';
const DONE = ['FULL_TIME', 'COMPLETED', 'PUBLISHED'];

function FormStrip({ clubId, list, upcoming }: { clubId: string; list: Fixture[]; upcoming?: boolean }) {
  if (!list.length) return <Empty title={upcoming ? 'No upcoming matches' : 'No results yet'} />;
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {list.map((f) => {
        const home = f.homeClubId === clubId;
        const opp = home ? f.awayClub : f.homeClub;
        const us = home ? f.homeScore : f.awayScore;
        const them = home ? f.awayScore : f.homeScore;
        const bg = upcoming ? colors.faint : us > them ? colors.win : us < them ? colors.clay : 'rgba(10,31,60,.15)';
        const fg = upcoming || us === them ? colors.ink : colors.white;
        return (
          <Pressable key={f.id} onPress={() => router.push(`/match/${f.id}`)} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: 10, color: colors.muted, fontWeight: '700' }}>GW{(f as Fixture & { gameweek?: { number: number } | null }).gameweek?.number ?? '-'}</Text>
            <ClubCrest club={opp} size={28} />
            <Text style={{ fontSize: 10, fontWeight: '800', color: colors.ink }}>
              {opp.shortName} ({home ? 'H' : 'A'})
            </Text>
            <View style={{ alignSelf: 'stretch', backgroundColor: bg, borderRadius: 6, paddingVertical: 2 }}>
              <Text style={{ textAlign: 'center', fontSize: 11, fontWeight: '800', color: fg }}>{upcoming ? time(f.kickoffAt) : `${f.homeScore}-${f.awayScore}`}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function Leaders({ title, rows }: { title: string; rows: ClubLeader[] }) {
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      {rows.length ? (
        rows.map((r, i) => (
          <Pressable key={r.id} onPress={() => router.push(`/player/${r.id}`)} style={styles.leader}>
            <Text style={{ width: 18, color: colors.muted, fontSize: 12 }}>{i + 1}</Text>
            <Text style={[type.h3, { flex: 1 }]} numberOfLines={1}>
              {r.firstName} {r.lastName} <Text style={type.small}>{r.position}</Text>
            </Text>
            <Text style={{ fontWeight: '800', fontSize: 16, color: colors.ink }}>{r.value}</Text>
          </Pressable>
        ))
      ) : (
        <Text style={type.small}>No data yet.</Text>
      )}
    </Card>
  );
}

export default function ClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch, isRefetching } = useClub(id);
  const [tab, setTab] = useState<Tab>('overview');
  const [formView, setFormView] = useState<'previous' | 'upcoming'>('previous');
  if (isLoading) return <Loading />;
  if (error || !data)
    return (
      <Screen>
        <ErrorView error={error} onRetry={refetch} />
      </Screen>
    );
  const { club, standing } = data;
  const next = data.live ?? data.nextFixture;
  const results = data.fixtures.filter((f) => DONE.includes(f.status)).reverse();
  const coming = data.fixtures.filter((f) => !DONE.includes(f.status));
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: club.shortName, headerStyle: { backgroundColor: club.primaryColor }, headerRight: () => <ShareButton item={shareClub(club)} light compact /> }} />
      <View style={[styles.hero, { backgroundColor: club.primaryColor }]}>
        <View style={styles.heroShade} />
        <Row style={{ gap: 14 }}>
          <View style={styles.crestBox}>
            <ClubCrest club={club} size={64} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.name}>{club.name}</Text>
            {club.stadium ? (
              <Row style={{ gap: 4 }}>
                <Ionicons name="location-outline" size={13} color="rgba(255,255,255,.8)" />
                <Text style={styles.sub} numberOfLines={1}>
                  {club.stadium}
                </Text>
              </Row>
            ) : null}
            <Text style={styles.sub}>
              {club.city ? `${club.city} · ` : ''}
              {club.followers} following
            </Text>
          </View>
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 14 }}>
          <Row>
            <FollowButton kind="club" id={club.id} light />
            <Pressable onPress={() => router.push('/alerts')} hitSlop={6} style={styles.bell} accessibilityRole="button" accessibilityLabel="Club alerts">
              <Ionicons name="notifications-outline" size={18} color={colors.white} />
            </Pressable>
          </Row>
          {standing && (
            <Text style={styles.position}>
              {standing.position}
              <Text style={styles.positionSub}> in the UPL · {standing.points} pts</Text>
            </Text>
          )}
        </Row>
      </View>

      <ClubLinks clubName={club.name} />

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'news', label: 'News' },
          { value: 'matches', label: 'Matches' },
          { value: 'squad', label: 'Squad' },
          { value: 'stats', label: 'Stats' },
        ]}
      />

      {tab === 'overview' && (
        <>
          <Card>
            <SectionTitle>{data.live ? '🔴 Live now' : 'Next match'}</SectionTitle>
            {next ? (
              <>
                <FixtureRow f={next} />
                <Text style={[type.small, { textAlign: 'center' }]}>
                  {dateTime(next.kickoffAt)}
                  {next.venue ? ` · ${next.venue}` : ''}
                </Text>
              </>
            ) : (
              <Empty title="No match scheduled" />
            )}
          </Card>
          <Card>
            <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={type.h2}>Team form</Text>
              <View style={{ width: 170 }}>
                <Segmented value={formView} onChange={setFormView} options={[{ value: 'previous', label: 'Previous' }, { value: 'upcoming', label: 'Upcoming' }]} />
              </View>
            </Row>
            <FormStrip clubId={club.id} list={formView === 'previous' ? data.recent : data.upcoming} upcoming={formView === 'upcoming'} />
          </Card>
          <Card>
            <SectionTitle action="Full table" onAction={() => router.push('/fixtures?view=table')}>
              Table
            </SectionTitle>
            <LeagueTable rows={data.table} around={club.id} highlight={club.id} />
          </Card>
          <Leaders title="Top scorers" rows={data.leaders.goals} />
        </>
      )}

      {tab === 'news' && <ClubNews clubId={club.id} clubName={club.name} />}

      {tab === 'matches' && (
        <>
          <Card>
            <SectionTitle>Fixtures</SectionTitle>
            {coming.length ? coming.map((f) => <FixtureRow key={f.id} f={f} />) : <Empty title="No fixtures left" />}
          </Card>
          <Card>
            <SectionTitle>Results</SectionTitle>
            {results.length ? results.map((f) => <FixtureRow key={f.id} f={f} />) : <Empty title="No results yet" />}
          </Card>
        </>
      )}

      {tab === 'squad' &&
        POSITIONS.map((pos) => {
          const list = data.squad.filter((p) => p.position === pos);
          if (!list.length) return null;
          return (
            <Card key={pos}>
              <SectionTitle>{`${POSITION_LABELS[pos]}s`}</SectionTitle>
              {list.map((p) => (
                <Pressable key={p.id} onPress={() => router.push(`/player/${p.id}`)} style={styles.leader}>
                  <Shirt primary={club.primaryColor} secondary={club.secondaryColor} gk={p.position === 'GK'} size={34} />
                  <View style={{ flex: 1 }}>
                    <Row style={{ gap: 4 }}>
                      <Text style={type.h3} numberOfLines={1}>
                        {p.firstName} {p.lastName}
                      </Text>
                      <AvailabilityFlag player={p} />
                    </Row>
                    <Text style={type.small}>
                      #{p.shirtNumber ?? '-'} · {price(p.price)} · {p.seasonStats?.appearances ?? 0} apps · {p.seasonStats?.goals ?? 0} goals
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                </Pressable>
              ))}
            </Card>
          );
        })}

      {tab === 'stats' && (
        <>
          <StatGrid>
            <Stat accent label="Points" value={standing?.points ?? 0} hint={`${standing?.played ?? 0} played`} />
            <Stat label="W / D / L" value={`${standing?.won ?? 0}/${standing?.drawn ?? 0}/${standing?.lost ?? 0}`} />
            <Stat label="Goals scored" value={data.totals.goalsFor} />
            <Stat label="Conceded" value={data.totals.goalsAgainst} />
            <Stat label="Clean sheets" value={data.totals.cleanSheets} />
            <Stat label="Cards" value={`${data.totals.yellowCards}🟨 ${data.totals.redCards}🟥`} />
          </StatGrid>
          {standing && (
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={type.h3}>Last 5</Text>
                <FormPills form={standing.form} size={24} />
              </Row>
            </Card>
          )}
          <Leaders title="Goals" rows={data.leaders.goals} />
          <Leaders title="Assists" rows={data.leaders.assists} />
          <Leaders title="Appearances" rows={data.leaders.appearances} />
          <Text style={type.small}>Season totals from the official UPL player list, topped up by our own match analysts.</Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, padding: 18, overflow: 'hidden' },
  heroShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10,31,60,.35)' },
  crestBox: { backgroundColor: 'rgba(255,255,255,.92)', borderRadius: 20, padding: 8 },
  name: { color: colors.white, fontSize: 24, fontWeight: '900', letterSpacing: -0.4 },
  sub: { color: 'rgba(255,255,255,.8)', fontSize: 12 },
  bell: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,.5)' },
  position: { color: colors.white, fontSize: 26, fontWeight: '900' },
  positionSub: { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,.75)' },
  leader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
});
