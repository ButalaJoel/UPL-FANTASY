/** A best eleven on the pitch, with its top scorer below. */
import { colors, playerShortName, type DreamXI } from '@kiwanja/client';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Pitch } from '@/components/Pitch';
import { Card, Ionicons, type } from '@/components/ui';

export function DreamEleven({ xi, starLabel }: { xi: DreamXI; starLabel: string }) {
  const { player, points } = xi.star;
  return (
    <>
      <Pitch
        starters={xi.players.map((p) => ({ key: p.player.id, position: p.player.position, name: playerShortName(p.player), club: p.player.club, caption: `${p.points} pts`, badge: p.player.id === player.id ? '★' : null }))}
        onSelect={(id) => router.push(`/player/${id}`)}
      />
      <Card onPress={() => router.push(`/player/${player.id}`)} style={styles.star}>
        <View style={styles.icon}>
          <Ionicons name="star" size={22} color={colors.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={type.label}>{starLabel}</Text>
          <Text style={styles.name} numberOfLines={1}>
            {player.firstName} {player.lastName}
          </Text>
          <Text style={type.small}>{player.club.name}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.points}>{points}</Text>
          <Text style={type.small}>points</Text>
        </View>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  star: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 17, fontWeight: '900', color: colors.ink },
  points: { fontSize: 26, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
});
