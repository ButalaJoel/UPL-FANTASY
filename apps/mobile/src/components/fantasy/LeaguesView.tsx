import type React from 'react';
import { colors, cupStatusLabel, groupLeagues, myCupLine, useAuth, useClubs, useCups, useLeagueMutations, useMyLeagues, usePublicLeagues, type League } from '@kiwanja/client';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ClubCrest } from '@/components/brand';
import { InviteBox, RankMove } from '@/components/LeagueParts';
import { Button, Card, Empty, ErrorView, Ionicons, Loading, Row, Screen, SectionTitle, Segmented, Sheet, type } from '@/components/ui';

function LeagueIcon({ l }: { l: League }) {
  if (l.club) return <ClubCrest club={l.club} size={28} />;
  const icon = l.type === 'H2H' ? 'flash' : l.isSystem ? 'ribbon' : l.visibility === 'PRIVATE' ? 'lock-closed' : 'globe';
  const tint = l.type === 'H2H' ? colors.clay : l.isSystem ? colors.gold : colors.pitch;
  return (
    <View style={[styles.icon, { backgroundColor: l.type === 'H2H' ? colors.clayLight : l.isSystem ? colors.goldLight : colors.pitchLight }]}>
      <Ionicons name={icon} size={15} color={tint} />
    </View>
  );
}

function LeagueRow({ l, right }: { l: League; right?: React.ReactNode }) {
  return (
    <Pressable onPress={() => router.push(`/league/${l.id}`)} style={styles.row}>
      <LeagueIcon l={l} />
      <View style={{ flex: 1 }}>
        <Text style={type.h3} numberOfLines={1}>
          {l.name}
        </Text>
        <Text style={type.small}>
          {l._count.members} {l._count.members === 1 ? 'team' : 'teams'}
          {l.isOwner ? ' · you are admin' : ''}
        </Text>
      </View>
      {right ?? (
        <>
          <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
            <Row style={{ gap: 5 }}>
              <RankMove rank={l.myRank} lastRank={l.myLastRank} />
              <Text style={styles.rank}>{l.myRank ? l.myRank.toLocaleString() : '-'}</Text>
            </Row>
            <Text style={styles.last}>{l.myLastRank ? `was ${l.myLastRank.toLocaleString()}` : ' '}</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        </>
      )}
    </Pressable>
  );
}

export function LeaguesView({ seg }: { seg?: React.ReactNode }) {
  const { user } = useAuth();
  const mine = useMyLeagues(!!user);
  const pub = usePublicLeagues();
  const cups = useCups();
  const m = useLeagueMutations();
  const [sheet, setSheet] = useState<'create' | 'join' | 'club' | null>(null);
  const myIds = new Set(mine.data?.leagues.map((l) => l.id));
  const groups = groupLeagues(mine.data?.leagues ?? []);
  const openPublic = (pub.data ?? []).filter((l) => !myIds.has(l.id));
  const hasClubLeague = mine.data?.leagues.some((l) => l.clubId);
  const refresh = () => {
    mine.refetch();
    pub.refetch();
    cups.refetch();
  };
  return (
    <Screen onRefresh={refresh} refreshing={mine.isRefetching}>
      {seg}
      <View style={styles.hero}>
        <View style={styles.heroStripe} />
        <Text style={styles.eyebrow}>Leagues & cups</Text>
        <Text style={styles.heroTitle}>Beat your friends</Text>
        <Text style={styles.heroSub}>Create a league, then send the code on WhatsApp.</Text>
        {user && (
          <Row style={{ marginTop: 12 }}>
            <Button style={{ flex: 1 }} small variant="gold" icon="add" title="Create" onPress={() => setSheet('create')} />
            <Button style={{ flex: 1 }} small variant="dark" icon="key-outline" title="Join with code" onPress={() => setSheet('join')} />
          </Row>
        )}
      </View>
      {!user ? (
        <Card>
          <Empty title="Sign in to see your leagues" icon="trophy-outline" />
          <Button title="Sign in" onPress={() => router.push('/login')} />
        </Card>
      ) : mine.isLoading ? (
        <Loading />
      ) : groups.length ? (
        groups.map((g) => (
          <Card key={g.key}>
            <SectionTitle>{g.title}</SectionTitle>
            <Text style={[type.small, { marginTop: -4, marginBottom: 4 }]}>{g.help}</Text>
            {g.leagues.map((l) => (
              <LeagueRow key={l.id} l={l} />
            ))}
            {g.key === 'GENERAL' && !hasClubLeague ? (
              <Pressable onPress={() => setSheet('club')} style={[styles.row, { borderBottomWidth: 0 }]}>
                <Ionicons name="heart-outline" size={18} color={colors.pitch} />
                <Text style={{ color: colors.pitch, fontWeight: '700', flex: 1 }}>Pick your favourite club to join its fans league</Text>
              </Pressable>
            ) : null}
          </Card>
        ))
      ) : (
        <Card>
          <Empty title="No leagues yet">Pick your squad first, then create or join a league.</Empty>
        </Card>
      )}
      {openPublic.length > 0 && (
        <Card>
          <SectionTitle>Public leagues to join</SectionTitle>
          {openPublic.map((l) => (
            <LeagueRow key={l.id} l={l} right={user ? <Button small variant="ghost" title="Join" loading={m.joinPublic.isPending && m.joinPublic.variables === l.id} onPress={() => m.joinPublic.mutate(l.id)} /> : undefined} />
          ))}
          <ErrorView error={m.joinPublic.error} />
        </Card>
      )}
      <Card>
        <SectionTitle>Cups</SectionTitle>
        {cups.data?.length ? (
          cups.data.map((c) => {
            const run = mine.data?.cups.find((x) => x.id === c.id);
            return (
              <Pressable key={c.id} onPress={() => router.push(`/cup/${c.id}`)} style={styles.row}>
                <Ionicons name="trophy" size={18} color={colors.gold} />
                <View style={{ flex: 1 }}>
                  <Text style={type.h3} numberOfLines={1}>
                    {c.name}
                  </Text>
                  <Text style={type.small} numberOfLines={1}>
                    {run ? myCupLine(run) : c.league?.name ?? 'All teams'}
                  </Text>
                </View>
                <Text style={[type.small, { fontWeight: '700' }]}>{cupStatusLabel(c)}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </Pressable>
            );
          })
        ) : (
          <Text style={type.small}>The UPL Fantasy Cup is drawn once a gameweek of points is final. Every team is entered automatically.</Text>
        )}
      </Card>
      <CreateLeague open={sheet === 'create'} onClose={() => setSheet(null)} />
      <JoinLeague open={sheet === 'join'} onClose={() => setSheet(null)} />
      <FavouriteClub open={sheet === 'club'} onClose={() => setSheet(null)} />
    </Screen>
  );
}

function FavouriteClub({ open, onClose }: { open: boolean; onClose: () => void }) {
  const clubs = useClubs();
  const { setFavouriteClub } = useLeagueMutations();
  return (
    <Sheet open={open} onClose={onClose} title="Your favourite club" tall>
      <Text style={[type.small, { marginBottom: 8 }]}>You'll join its fans league and see how you rank against other supporters.</Text>
      <ErrorView error={setFavouriteClub.error} />
      <ScrollView contentContainerStyle={{ gap: 2 }}>
        {clubs.data?.map((c) => (
          <Pressable key={c.id} style={styles.row} onPress={() => setFavouriteClub.mutate(c.id, { onSuccess: onClose })}>
            <ClubCrest club={c} size={28} />
            <Text style={[type.h3, { flex: 1 }]}>{c.name}</Text>
            {setFavouriteClub.isPending && setFavouriteClub.variables === c.id ? <Loading /> : <Ionicons name="chevron-forward" size={16} color={colors.muted} />}
          </Pressable>
        ))}
      </ScrollView>
    </Sheet>
  );
}

function CreateLeague({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { create } = useLeagueMutations();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'CLASSIC' | 'H2H'>('CLASSIC');
  const close = () => {
    create.reset();
    setName('');
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title={create.data ? 'League created' : 'Create a league'}>
      {create.data ? (
        <View style={{ gap: 12 }}>
          <Text style={type.body}>
            <Text style={{ fontWeight: '800' }}>{create.data.name}</Text> is ready. Send the code to your friends: they join from Leagues, Join with code.
          </Text>
          <InviteBox league={create.data} />
          <Button
            variant="ghost"
            title="Open league"
            onPress={() => {
              const id = create.data!.id;
              close();
              router.push(`/league/${id}`);
            }}
          />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <TextInput style={styles.input} placeholder="League name" placeholderTextColor={colors.muted} value={name} onChangeText={setName} maxLength={40} />
          <Segmented value={kind} onChange={setKind} options={[{ value: 'CLASSIC', label: 'Classic' }, { value: 'H2H', label: 'Head-to-head' }]} />
          <Text style={type.small}>{kind === 'CLASSIC' ? 'Ranked by total points all season.' : 'Play one rival each gameweek: 3 points for a win, 1 for a draw.'} Only people with the code can join.</Text>
          <ErrorView error={create.error} />
          <Button title="Create league" disabled={name.trim().length < 3} loading={create.isPending} onPress={() => create.mutate({ name: name.trim(), type: kind })} />
        </View>
      )}
    </Sheet>
  );
}

function JoinLeague({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { joinByCode } = useLeagueMutations();
  const [code, setCode] = useState('');
  const close = () => {
    joinByCode.reset();
    setCode('');
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title="Join a league">
      {joinByCode.data ? (
        <View style={{ gap: 12 }}>
          <Text style={type.body}>
            You joined <Text style={{ fontWeight: '800' }}>{joinByCode.data.name}</Text>.
          </Text>
          <Button
            title="Open league"
            onPress={() => {
              const id = joinByCode.data!.id;
              close();
              router.push(`/league/${id}`);
            }}
          />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <TextInput style={[styles.input, styles.codeInput]} placeholder="CODE" placeholderTextColor={colors.muted} value={code} onChangeText={(t) => setCode(t.toUpperCase())} autoCapitalize="characters" autoCorrect={false} />
          <ErrorView error={joinByCode.error} />
          <Button title="Join" disabled={code.trim().length < 4} loading={joinByCode.isPending} onPress={() => joinByCode.mutate(code)} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  input: { backgroundColor: colors.white, borderRadius: 12, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.ink },
  codeInput: { textAlign: 'center', letterSpacing: 6, fontWeight: '800', fontSize: 22 },
  icon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rank: { fontSize: 16, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  last: { fontSize: 10, color: colors.muted },
  hero: { backgroundColor: colors.pitch, borderRadius: 24, padding: 18, overflow: 'hidden' },
  heroStripe: { position: 'absolute', right: 40, top: -50, width: 14, height: 120, borderRadius: 4, backgroundColor: colors.gold, transform: [{ rotate: '28deg' }] },
  eyebrow: { color: colors.gold, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  heroTitle: { color: colors.white, fontSize: 24, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,.75)', fontSize: 13 },
});
