import { candidateCaption, candidateName, colors, pollBasisNote, shareTeamVote, useAuth, useTeamVote, type TeamSlot } from '@kiwanja/client';
import { POSITIONS, type Position } from '@kiwanja/core';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ClubCrest } from '@/components/brand';
import { Pitch, type PitchSlot } from '@/components/Pitch';
import { ShareButton } from '@/components/ShareButton';
import { Button, Card, Empty, ErrorView, Ionicons, Loading, Screen, Segmented, type } from '@/components/ui';

const toPitch = (slots: TeamSlot[], votes: boolean): PitchSlot[] =>
  slots.map((s) => ({ key: s.key, position: s.position, empty: !s.candidate, name: s.candidate ? candidateName(s.candidate) : undefined, club: s.candidate?.player.club, caption: s.candidate ? candidateCaption(s.candidate, votes) : undefined }));

/** Fans pick their eleven of the gameweek; the most-voted eleven becomes the fans' Team of the Week. */
export default function TeamOfTheWeek() {
  const { user } = useAuth();
  const v = useTeamVote();
  const [view, setView] = useState<'mine' | 'fans'>('mine');
  const [pos, setPos] = useState<Position>('GK');
  if (v.poll.isLoading) return <Loading />;
  const p = v.data;
  if (!p)
    return (
      <Screen onRefresh={v.poll.refetch}>
        {v.poll.error ? <ErrorView error={v.poll.error} onRetry={v.poll.refetch} /> : <Empty icon="trophy-outline" title="No vote open yet">Voting for the Team of the Week opens when a gameweek&apos;s matches are over.</Empty>}
      </Screen>
    );
  const picking = v.editing && view === 'mine';
  return (
    <Screen onRefresh={v.poll.refetch} refreshing={v.poll.isRefetching}>
      <Stack.Screen options={{ title: 'Team of the Week', headerRight: () => <ShareButton item={shareTeamVote(p.gameweek.name, !!p.myTeam)} light compact /> }} />
      <View>
        <Text style={type.h1}>{p.gameweek.name}</Text>
        <Text style={type.body}>
          {p.totalVotes} {p.totalVotes === 1 ? 'fan has' : 'fans have'} voted
        </Text>
      </View>
      <Segmented value={view} onChange={setView} options={[{ value: 'mine', label: 'My eleven' }, { value: 'fans', label: 'Fans’ eleven' }]} />
      {view === 'fans' ? (
        v.fansXI ? (
          <>
            <Pitch starters={toPitch(v.fansXI, true)} />
            <Text style={[type.small, { textAlign: 'center' }]}>{p.fansTeam!.formation}. Each figure is the share of voters who picked that player.</Text>
          </>
        ) : (
          <Empty icon="trophy-outline" title="No votes yet">The fans&apos; eleven appears after the first vote.</Empty>
        )
      ) : (
        <>
          {picking ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>
              {p.formations.map((f) => {
                const on = f === v.formation;
                return (
                  <Pressable key={f} onPress={() => v.setFormation(f)} style={[s.formation, on && { backgroundColor: colors.ink }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                    <Text style={{ fontWeight: '800', color: on ? colors.white : colors.ink }}>{f}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
          <Pitch
            starters={toPitch(v.myXI, false)}
            onSelect={
              picking
                ? (key) => {
                    const slot = v.myXI.find((x) => x.key === key)!;
                    setPos(slot.position);
                    if (slot.candidate) v.toggle(slot.candidate.player.id);
                  }
                : undefined
            }
          />
          {picking ? (
            <>
              {user ? (
                <Button title={v.complete ? 'Send my vote' : `Pick ${11 - v.picks.length} more`} disabled={!v.complete} loading={v.save.isPending} onPress={() => v.save.mutate()} />
              ) : (
                <Button title="Sign in to vote" onPress={() => router.push('/login')} />
              )}
              <ErrorView error={v.save.error} />
              <Segmented value={pos} onChange={setPos} options={POSITIONS.map((x) => ({ value: x, label: x }))} />
              <Card style={{ paddingVertical: 4 }}>
                {p.candidates
                  .filter((c) => c.player.position === pos)
                  .map((c) => {
                    const on = v.picks.includes(c.player.id);
                    const full = !on && v.lineFull(pos);
                    return (
                      <Pressable key={c.player.id} onPress={() => v.toggle(c.player.id)} disabled={full} style={({ pressed }) => [s.row, full && { opacity: 0.4 }, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityState={{ selected: on, disabled: full }}>
                        <ClubCrest club={c.player.club} size={30} />
                        <View style={{ flex: 1 }}>
                          <Text style={type.h3} numberOfLines={1}>
                            {c.player.firstName} {c.player.lastName}
                          </Text>
                          <Text style={type.small} numberOfLines={1}>
                            {c.match}
                            {c.points != null ? ` · ${c.points} pts` : ''}
                          </Text>
                        </View>
                        <Ionicons name={on ? 'checkmark-circle' : 'add-circle-outline'} size={26} color={on ? colors.pitch : colors.muted} />
                      </Pressable>
                    );
                  })}
              </Card>
              <Text style={type.small}>{pollBasisNote(p)}</Text>
            </>
          ) : (
            <Card style={{ gap: 10 }}>
              <Text style={type.body}>Your vote is in. You can change it until the next gameweek&apos;s vote opens.</Text>
              <Button variant="ghost" title="Change my eleven" onPress={v.startEditing} />
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  formation: { backgroundColor: colors.faint, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
});
