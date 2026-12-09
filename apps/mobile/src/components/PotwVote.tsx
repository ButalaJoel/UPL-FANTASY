import { colors, errorMessage, useAuth, usePlayerOfWeekVote } from '@kiwanja/client';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ClubCrest } from './brand';
import { Ionicons } from './ui';

/** Fan vote for the Player of the Week, from the latest gameweek's top fantasy scorers. */
export function PotwVote() {
  const { user } = useAuth();
  const { poll, vote } = usePlayerOfWeekVote();
  const p = poll.data;
  if (!p || !p.candidates.length) return null;
  const voted = !!p.myVote;
  return (
    <View style={s.card}>
      <View style={s.head}>
        <Text style={s.kicker}>{p.gameweek.name} · Fan vote</Text>
        <Text style={s.title}>Player of the Week</Text>
        <Text style={s.sub}>{voted ? `Thanks for voting. ${p.totalVotes} ${p.totalVotes === 1 ? 'vote' : 'votes'} so far.` : 'Tap the standout player from this week’s matches.'}</Text>
      </View>
      {p.candidates.map((c) => {
        const mine = p.myVote === c.player.id;
        return (
          <Pressable
            key={c.player.id}
            disabled={vote.isPending}
            onPress={() => (user ? vote.mutate(c.player.id) : router.push('/login'))}
            onLongPress={() => router.push(`/player/${c.player.id}`)}
            style={[s.row, mine && { borderColor: colors.gold }]}
            accessibilityRole="button"
            accessibilityLabel={`Vote for ${c.player.firstName} ${c.player.lastName}`}
          >
            {voted && <View style={[s.bar, { width: `${c.pct}%` }]} />}
            <ClubCrest club={c.player.club} size={30} />
            <View style={{ flex: 1 }}>
              <Text style={s.name} numberOfLines={1}>
                {c.player.firstName} {c.player.lastName}
              </Text>
              <Text style={s.meta} numberOfLines={1}>
                {c.player.position} · {c.match} · {c.points} pts
              </Text>
            </View>
            {voted ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                {mine && <Ionicons name="checkmark-circle" size={16} color={colors.gold} />}
                <Text style={s.pct}>{c.pct}%</Text>
              </View>
            ) : (
              <View style={s.voteBtn}>
                <Text style={{ fontWeight: '800', fontSize: 12, color: colors.ink }}>Vote</Text>
              </View>
            )}
          </Pressable>
        );
      })}
      {!user && <Text style={[s.sub, { paddingHorizontal: 4 }]}>Sign in to vote. You can change your vote until the next gameweek is scored.</Text>}
      {vote.error ? <Text style={{ color: colors.clay }}>{errorMessage(vote.error)}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.ink, borderRadius: 24, padding: 14, gap: 8 },
  head: { padding: 6, gap: 2 },
  kicker: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  title: { color: colors.white, fontSize: 22, fontWeight: '900' },
  sub: { color: 'rgba(255,255,255,.7)', fontSize: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,.1)', overflow: 'hidden' },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: 'rgba(14,101,172,.25)' },
  name: { color: colors.white, fontWeight: '800', fontSize: 14 },
  meta: { color: 'rgba(255,255,255,.6)', fontSize: 11 },
  pct: { color: colors.white, fontWeight: '900', fontSize: 16 },
  voteBtn: { backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
});
