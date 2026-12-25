import { colors, SET_PIECE_KINDS, usePrizes, type SetPieceClub } from '@kiwanja/client';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ClubCrest } from '@/components/brand';
import { Card, Ionicons, type IconName } from '@/components/ui';

/** One club's penalty, free-kick and corner takers, first choice in bold. */
export function SetPieceCard({ row }: { row: SetPieceClub }) {
  const empty = !row.penalties.length && !row.freeKicks.length && !row.corners.length;
  return (
    <Card style={{ gap: 8 }}>
      <Pressable onPress={() => router.push(`/club/${row.club.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <ClubCrest club={row.club} size={26} />
        <Text style={[s.club, { flex: 1 }]}>{row.club.name}</Text>
        {row.provisional ? <Text style={s.provisional}>Provisional</Text> : null}
      </Pressable>
      {empty ? (
        <Text style={s.muted}>Not confirmed yet.</Text>
      ) : (
        SET_PIECE_KINDS.map((k) => (
          <View key={k.key} style={{ flexDirection: 'row', gap: 8 }}>
            <Text style={[s.kind, { width: 78 }]}>{k.label}</Text>
            <Text style={{ flex: 1 }}>
              {row[k.key].length ? (
                row[k.key].map((p, i) => (
                  <Text key={p.id} onPress={() => router.push(`/player/${p.id}`)} style={i === 0 ? s.first : s.other}>
                    {i > 0 ? ', ' : ''}
                    {p.lastName}
                  </Text>
                ))
              ) : (
                <Text style={s.muted}>-</Text>
              )}
            </Text>
          </View>
        ))
      )}
      {row.note ? <Text style={s.muted}>{row.note}</Text> : null}
    </Card>
  );
}

const PRIZE_ICONS: IconName[] = ['trophy', 'gift', 'ribbon', 'star'];

export function PrizesList({ compact }: { compact?: boolean }) {
  const { data } = usePrizes();
  if (!data) return null;
  return (
    <View style={{ gap: 8 }}>
      {data.items.slice(0, compact ? 4 : undefined).map((p, i) => (
        <Card key={p.title} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
          <View style={s.prizeIcon}>
            <Ionicons name={PRIZE_ICONS[i % PRIZE_ICONS.length]} size={20} color={colors.gold} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.kind}>{p.title}</Text>
            <Text style={s.prize}>{p.prize}</Text>
            {p.detail && !compact ? <Text style={s.muted}>{p.detail}</Text> : null}
          </View>
        </Card>
      ))}
      {!data.confirmed ? <Text style={[s.muted, { paddingHorizontal: 4 }]}>Prizes are provisional until confirmed.</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  club: { fontSize: 16, fontWeight: '900', color: colors.ink },
  kind: { fontSize: 10, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6, paddingTop: 2 },
  provisional: { fontSize: 10, fontWeight: '800', color: colors.gold, backgroundColor: colors.goldLight, textTransform: 'uppercase', letterSpacing: 0.6, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3 },
  first: { fontSize: 14, fontWeight: '800', color: colors.ink },
  other: { fontSize: 14, color: colors.muted },
  muted: { fontSize: 13, color: colors.muted },
  prizeIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
  prize: { fontSize: 16, fontWeight: '900', color: colors.ink, marginTop: 2 },
});
