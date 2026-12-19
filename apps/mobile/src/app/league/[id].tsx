import { colors, useLeague, useLeagueMutations, type H2HData, type League, type Standings, type StandingsRow } from '@kiwanja/client';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, ClubCrest } from '@/components/brand';
import { InviteBox, RankMove } from '@/components/LeagueParts';
import { Button, Card, ErrorView, Ionicons, Loading, Row, Screen, Sheet, inputStyle, type } from '@/components/ui';

export default function LeagueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch, isRefetching } = useLeague(id);
  const { leave } = useLeagueMutations();
  const [sheet, setSheet] = useState<'invite' | 'admin' | 'leave' | null>(null);
  if (isLoading) return <Loading />;
  if (error || !data) return <Screen><ErrorView error={error} onRetry={refetch} /></Screen>;
  const l = data.league;
  const me = data.me;
  const canInvite = !l.isSystem && !!me?.isMember && !!l.code;
  return (
    <Screen onRefresh={refetch} refreshing={isRefetching}>
      <Stack.Screen options={{ title: l.name }} />
      <View style={styles.hero}>
        <View style={styles.heroBar} />
        <Row>
          {l.club ? (
            <ClubCrest club={l.club} size={44} />
          ) : (
            <View style={styles.heroIcon}>
              <Ionicons name={l.type === 'H2H' ? 'flash' : l.isSystem ? 'ribbon' : 'trophy'} size={22} color={colors.gold} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle} numberOfLines={2}>
              {l.name}
            </Text>
            <Text style={styles.heroSub}>
              {l.type === 'H2H' ? `Head-to-head · from GW${l.startGameweek}` : 'Classic'} · {l._count.members} {l._count.members === 1 ? 'team' : 'teams'}
              {l.owner ? ` · admin ${l.owner.displayName}` : ''}
            </Text>
          </View>
        </Row>
        {(canInvite || me?.isOwner || me?.canLeave) && (
          <Row style={{ marginTop: 12 }}>
            {canInvite && <Button style={{ flex: 1 }} small variant="gold" icon="person-add-outline" title="Invite" onPress={() => setSheet('invite')} />}
            {me?.isOwner && <Button style={{ flex: 1 }} small variant="dark" icon="settings-outline" title="Admin" onPress={() => setSheet('admin')} />}
            {me?.canLeave && !me.isOwner && <Button style={{ flex: 1 }} small variant="dark" icon="exit-outline" title="Leave" onPress={() => setSheet('leave')} />}
          </Row>
        )}
      </View>
      {data.standings && <ClassicTable s={data.standings} myTeamId={me?.teamId ?? null} />}
      {data.h2h && <H2HView h={data.h2h} />}
      <Sheet open={sheet === 'invite'} onClose={() => setSheet(null)} title={`Invite friends to ${l.name}`}>
        <InviteBox league={l} />
      </Sheet>
      {me?.isOwner && <LeagueAdmin open={sheet === 'admin'} onClose={() => setSheet(null)} league={l} rows={data.standings?.rows ?? []} myTeamId={me.teamId} />}
      <Sheet open={sheet === 'leave'} onClose={() => setSheet(null)} title={`Leave ${l.name}?`}>
        <View style={{ gap: 10 }}>
          <Text style={type.body}>Your team leaves this league's table. You can join again later with the code.</Text>
          <ErrorView error={leave.error} />
          <Button title="Leave league" style={{ backgroundColor: colors.clay }} loading={leave.isPending} onPress={() => leave.mutate(l.id, { onSuccess: () => (setSheet(null), router.back()) })} />
        </View>
      </Sheet>
    </Screen>
  );
}

function LeagueAdmin({ open, onClose, league, rows, myTeamId }: { open: boolean; onClose: () => void; league: League; rows: StandingsRow[]; myTeamId: string | null }) {
  const { rename, removeTeam } = useLeagueMutations();
  const [name, setName] = useState(league.name);
  const [removing, setRemoving] = useState<StandingsRow | null>(null);
  return (
    <Sheet open={open} onClose={onClose} title="League admin" tall>
      <ScrollView contentContainerStyle={{ gap: 10 }}>
        <Text style={type.label}>League name</Text>
        <TextInput style={inputStyle} value={name} maxLength={40} onChangeText={setName} />
        <ErrorView error={rename.error} />
        <Button title={rename.isSuccess && name.trim() === league.name ? 'Saved' : 'Save name'} disabled={name.trim().length < 3 || name.trim() === league.name} loading={rename.isPending} onPress={() => rename.mutate({ id: league.id, name: name.trim() })} />
        {league.type === 'CLASSIC' && rows.length > 1 && (
          <>
            <Text style={[type.label, { marginTop: 8 }]}>Teams</Text>
            {rows
              .filter((r) => r.teamId !== myTeamId)
              .map((r) => (
                <Row key={r.teamId} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={type.h3}>{r.teamName}</Text>
                    <Text style={type.small}>{r.manager.displayName}</Text>
                  </View>
                  <Pressable onPress={() => setRemoving(r)} hitSlop={8}>
                    <Text style={{ color: colors.clay, fontWeight: '700' }}>Remove</Text>
                  </Pressable>
                </Row>
              ))}
          </>
        )}
        {removing && (
          <Card style={{ backgroundColor: colors.clayLight, gap: 8 }}>
            <Text style={type.body}>
              Remove <Text style={{ fontWeight: '800' }}>{removing.teamName}</Text> from {league.name}?
            </Text>
            <ErrorView error={removeTeam.error} />
            <Row>
              <Button style={{ flex: 1, backgroundColor: colors.clay }} small title="Remove" loading={removeTeam.isPending} onPress={() => removeTeam.mutate({ id: league.id, teamId: removing.teamId }, { onSuccess: () => setRemoving(null) })} />
              <Button style={{ flex: 1 }} small variant="ghost" title="Keep" onPress={() => setRemoving(null)} />
            </Row>
          </Card>
        )}
      </ScrollView>
    </Sheet>
  );
}

function ClassicTable({ s, myTeamId }: { s: Standings; myTeamId: string | null }) {
  const mine = s.rows.find((r) => r.teamId === myTeamId);
  return (
    <>
      {mine && (
        <Row>
          <View style={styles.mini}>
            <Row style={{ gap: 5 }}>
              <RankMove rank={mine.rank} lastRank={mine.lastRank} />
              <Text style={styles.miniValue}>{mine.rank}</Text>
            </Row>
            <Text style={styles.miniLabel}>Your rank</Text>
          </View>
          <View style={styles.mini}>
            <Text style={styles.miniValue}>{mine.gameweekPoints}</Text>
            <Text style={styles.miniLabel}>GW{s.gameweek?.number ?? ''} pts</Text>
          </View>
          <View style={styles.mini}>
            <Text style={styles.miniValue}>{mine.totalPoints}</Text>
            <Text style={styles.miniLabel}>Total</Text>
          </View>
        </Row>
      )}
      <Card style={{ paddingVertical: 6 }}>
        <Row style={styles.head}>
          <Text style={[type.label, { width: 48 }]}>Rank</Text>
          <Text style={[type.label, { flex: 1 }]}>Team</Text>
          <Text style={[type.label, styles.num]}>GW{s.gameweek?.number}</Text>
          <Text style={[type.label, styles.num]}>Total</Text>
        </Row>
        {s.rows.map((r) => (
          <Pressable key={r.teamId} onPress={() => router.push(`/team/${r.teamId}`)} style={[styles.row, r.teamId === myTeamId && styles.mineRow]}>
            <Row style={{ width: 48, gap: 4 }}>
              <RankMove rank={r.rank} lastRank={r.lastRank} />
              <Text style={styles.rank}>{r.rank}</Text>
            </Row>
            <Avatar name={r.manager.displayName} color={r.manager.avatarColor} size={28} />
            <View style={{ flex: 1 }}>
              <Text style={type.h3} numberOfLines={1}>
                {r.teamName}
              </Text>
              <Text style={type.small} numberOfLines={1}>
                {r.manager.displayName}
                {r.teamId === myTeamId ? ' · you' : ''}
              </Text>
            </View>
            <Text style={[styles.num, type.body]}>{r.gameweekPoints}</Text>
            <Text style={[styles.num, styles.total]}>{r.totalPoints}</Text>
          </Pressable>
        ))}
        {!s.rows.length && <Text style={[type.small, { textAlign: 'center', padding: 10 }]}>No teams yet: invite your friends.</Text>}
        {s.total > s.rows.length && <Text style={[type.small, { textAlign: 'center', padding: 8 }]}>Top {s.rows.length} of {s.total}</Text>}
      </Card>
      <Text style={[type.small, { fontSize: 11 }]}>Arrows show the change since before this gameweek.</Text>
    </>
  );
}

function H2HView({ h }: { h: H2HData }) {
  const gws = [...new Set(h.matches.map((m) => m.gameweekNumber))];
  const [gw, setGw] = useState<number>(h.matches.find((m) => !m.finished)?.gameweekNumber ?? gws[gws.length - 1] ?? 1);
  const name = (id: string | null) => (id ? h.teams[id]?.name ?? '?' : 'League average');
  return (
    <>
      <Card style={{ paddingVertical: 6 }}>
        <Row style={styles.head}>
          <Text style={[type.label, { flex: 1 }]}>Team</Text>
          {['P', 'W', 'D', 'L', 'Pts'].map((k) => (
            <Text key={k} style={[type.label, styles.small]}>
              {k}
            </Text>
          ))}
        </Row>
        {h.table.map((r, i) => (
          <Pressable key={r.teamId} onPress={() => router.push(`/team/${r.teamId}`)} style={styles.row}>
            <Text style={styles.rank}>{i + 1}</Text>
            <Text style={[type.h3, { flex: 1 }]} numberOfLines={1}>
              {name(r.teamId)}
            </Text>
            <Text style={styles.small}>{r.played}</Text>
            <Text style={styles.small}>{r.won}</Text>
            <Text style={styles.small}>{r.drawn}</Text>
            <Text style={styles.small}>{r.lost}</Text>
            <Text style={[styles.small, styles.total]}>{r.leaguePoints}</Text>
          </Pressable>
        ))}
        {!h.matches.length && <Text style={[type.small, { padding: 10, textAlign: 'center' }]}>The schedule is drawn when the league's first gameweek starts.</Text>}
      </Card>
      {gws.length > 0 && (
        <Card>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 8 }}>
            {gws.map((g) => (
              <Pressable key={g} onPress={() => setGw(g)} style={[styles.gwPill, g === gw && { backgroundColor: colors.ink }]}>
                <Text style={{ fontWeight: '800', fontSize: 12, color: g === gw ? colors.white : colors.ink }}>GW{g}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {h.matches
            .filter((m) => m.gameweekNumber === gw)
            .map((m) => (
              <Row key={m.id} style={{ paddingVertical: 8 }}>
                <Text style={[type.h3, { flex: 1, textAlign: 'right' }]} numberOfLines={1}>
                  {name(m.teamAId)}
                </Text>
                <View style={[styles.score, m.live ? { backgroundColor: colors.clay } : m.finished ? { backgroundColor: colors.ink } : null]}>
                  <Text style={{ fontWeight: '800', color: m.live || m.finished ? colors.white : colors.ink, fontVariant: ['tabular-nums'] }}>{m.finished || m.live ? `${m.scoreA} - ${m.scoreB}` : 'v'}</Text>
                </View>
                <Text style={[type.h3, { flex: 1 }]} numberOfLines={1}>
                  {name(m.teamBId)}
                </Text>
              </Row>
            ))}
        </Card>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  head: { paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rank: { minWidth: 24, textAlign: 'center', fontWeight: '800', color: colors.ink },
  mineRow: { backgroundColor: colors.goldLight, marginHorizontal: -12, paddingHorizontal: 12 },
  hero: { backgroundColor: colors.ink, borderRadius: 22, padding: 16, overflow: 'hidden' },
  heroBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: colors.gold },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,.1)', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.white, fontSize: 20, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,.6)', fontSize: 12 },
  mini: { flex: 1, backgroundColor: colors.white, borderRadius: 14, paddingVertical: 10, alignItems: 'center' },
  miniValue: { fontSize: 20, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  miniLabel: { fontSize: 10, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  num: { width: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
  small: { width: 28, textAlign: 'right', fontVariant: ['tabular-nums'], color: colors.ink },
  total: { fontWeight: '900', fontSize: 15, color: colors.ink },
  gwPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.faint },
  score: { minWidth: 54, alignItems: 'center', paddingVertical: 4, borderRadius: 8, backgroundColor: colors.faint },
});
