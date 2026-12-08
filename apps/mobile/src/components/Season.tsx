import { colors, useFollow, type FormResult, type TableRow } from '@kiwanja/client';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ClubCrest } from './brand';
import { Ionicons } from './ui';

const FORM_BG: Record<FormResult, string> = { W: colors.pitch, D: 'rgba(11,26,20,.15)', L: colors.clay };

export function FormPills({ form, size = 18 }: { form: FormResult[]; size?: number }) {
  if (!form.length) return <Text style={{ color: colors.muted, fontSize: 12 }}>-</Text>;
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      {form.map((r, i) => (
        <View key={i} style={{ width: size, height: size, borderRadius: 5, backgroundColor: FORM_BG[r], alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: size * 0.5, fontWeight: '800', color: r === 'D' ? colors.ink : colors.white }}>{r}</Text>
        </View>
      ))}
    </View>
  );
}

/** UPL league table. `around` shows only the three rows around one club (club page mini table). */
export function LeagueTable({ rows, highlight, around, limit, showForm }: { rows: TableRow[]; highlight?: string | null; around?: string; limit?: number; showForm?: boolean }) {
  let shown = limit ? rows.slice(0, limit) : rows;
  if (around) {
    const i = rows.findIndex((r) => r.clubId === around);
    const from = Math.max(0, Math.min(i - 1, rows.length - 3));
    shown = rows.slice(from, from + 3);
  }
  return (
    <View>
      <View style={[s.row, s.head]}>
        <Text style={[s.pos, s.headText]}>Pos</Text>
        <Text style={[s.headText, { flex: 1 }]}>Club</Text>
        <Text style={[s.num, s.headText]}>P</Text>
        {!showForm && <Text style={[s.num, s.headText]}>W</Text>}
        <Text style={[s.num, s.headText]}>GD</Text>
        <Text style={[s.num, s.headText]}>Pts</Text>
      </View>
      {shown.map((r) => (
        <Pressable
          key={r.clubId}
          onPress={() => router.push(`/club/${r.clubId}`)}
          style={({ pressed }) => [s.row, r.clubId === highlight && { backgroundColor: colors.goldLight }, pressed && { backgroundColor: colors.faint }]}
          accessibilityRole="button"
          accessibilityLabel={`${r.position}. ${r.club.name}, ${r.points} points`}
        >
          <View style={[s.zone, { backgroundColor: r.position === 1 ? colors.gold : r.position > rows.length - 3 ? colors.clay : 'transparent' }]} />
          <Text style={[s.pos, { fontWeight: '800', color: colors.ink }]}>{r.position}</Text>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ClubCrest club={r.club} size={22} />
            <View style={{ flexShrink: 1 }}>
              <Text style={s.club} numberOfLines={1}>
                {r.club.name}
              </Text>
              {showForm && <FormPills form={r.form} size={13} />}
            </View>
          </View>
          <Text style={s.num}>{r.played}</Text>
          {!showForm && <Text style={s.num}>{r.won}</Text>}
          <Text style={s.num}>{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</Text>
          <Text style={[s.num, { fontWeight: '800', color: colors.ink }]}>{r.points}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function FollowButton({ kind, id, light }: { kind: 'club' | 'player'; id: string; light?: boolean }) {
  const f = useFollow(kind, id);
  const bg = f.following ? (light ? colors.white : colors.ink) : light ? 'rgba(255,255,255,.18)' : colors.faint;
  const fg = f.following ? (light ? colors.ink : colors.white) : light ? colors.white : colors.ink;
  return (
    <Pressable
      onPress={() => (f.needsLogin ? router.push('/login') : f.toggle())}
      disabled={f.pending}
      style={({ pressed }) => [s.follow, { backgroundColor: bg }, light && !f.following && { borderWidth: 1, borderColor: 'rgba(255,255,255,.5)' }, pressed && { opacity: 0.8 }]}
      accessibilityRole="button"
      accessibilityState={{ selected: f.following }}
    >
      <Ionicons name={f.following ? 'heart' : 'heart-outline'} size={16} color={f.following ? colors.clay : fg} />
      <Text style={{ color: fg, fontWeight: '800', fontSize: 13 }}>{f.following ? 'Following' : 'Follow'}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingRight: 4, gap: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  head: { borderTopWidth: 0, paddingVertical: 4 },
  headText: { fontSize: 10, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  zone: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  pos: { width: 26, textAlign: 'center', fontSize: 13, color: colors.muted },
  club: { fontSize: 13, fontWeight: '700', color: colors.ink },
  num: { width: 30, textAlign: 'center', fontSize: 13, color: colors.ink, fontVariant: ['tabular-nums'] },
  follow: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
});
