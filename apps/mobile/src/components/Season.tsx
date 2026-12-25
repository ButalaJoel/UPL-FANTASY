import { colors, COMPETITIONS, useFollow, type Competition, type FormResult, type TableRow } from '@kiwanja/client';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ClubCrest, LogoMark } from './brand';
import { Ionicons } from './ui';

const BIG_LEAGUE_LOGO = require('../../assets/brand/big-league.png');

const FORM_BG: Record<FormResult, string> = { W: colors.win, D: 'rgba(10,31,60,.15)', L: colors.clay };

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

/** UPL league table. `around` shows only the three rows around one club (club page mini table). Pass `size` when `rows` is only part of the table. */
export function LeagueTable({ rows, highlight, around, limit, showForm, size = rows.length }: { rows: TableRow[]; highlight?: string | null; around?: string; limit?: number; showForm?: boolean; size?: number }) {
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
          <View style={[s.zone, { backgroundColor: r.position === 1 ? colors.gold : r.position > size - 3 ? colors.clay : 'transparent' }]} />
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

/**
 * Competition picker at the top of the Season tab. The UPL is live; Uganda's other competitions are
 * listed so fans see what is coming, and switch on as we start collecting their data.
 */
export function CompetitionBar() {
  const [soon, setSoon] = useState<Competition | null>(null);
  return (
    <View style={{ gap: 8 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {COMPETITIONS.map((c) => {
          const picked = soon?.id === c.id;
          return (
            <Pressable
              key={c.id}
              onPress={() => setSoon(c.live || picked ? null : c)}
              style={[compStyles.chip, c.live && compStyles.chipLive, picked && compStyles.chipSoon]}
              accessibilityState={{ selected: c.live }}
            >
              {c.logo === 'league' ? <LogoMark size={22} /> : c.logo === 'big-league' ? <Image source={BIG_LEAGUE_LOGO} style={{ width: 22, height: 22 }} resizeMode="contain" /> : <View style={compStyles.dot}><Text style={compStyles.dotText}>{c.short.slice(0, 2).toUpperCase()}</Text></View>}
              <Text style={[compStyles.label, c.live && { color: colors.white }]}>{c.short}</Text>
              {!c.live ? <Text style={compStyles.soon}>SOON</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      {soon ? (
        <View style={compStyles.note}>
          <Text style={{ fontSize: 12, color: colors.ink, lineHeight: 17 }}>
            <Text style={{ fontWeight: '800' }}>{soon.name}</Text> ({soon.tier.toLowerCase()}) is coming. We are adding Uganda&apos;s other competitions one by one as we start collecting their fixtures, results and stats.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const compStyles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: 999, paddingVertical: 5, paddingLeft: 5, paddingRight: 12, borderWidth: 1, borderColor: colors.line },
  chipLive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipSoon: { backgroundColor: colors.goldLight, borderColor: colors.gold },
  dot: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  dotText: { fontSize: 8, fontWeight: '800', color: colors.muted },
  label: { fontSize: 12, fontWeight: '800', color: colors.ink },
  soon: { fontSize: 8, fontWeight: '800', color: colors.muted, letterSpacing: 0.6 },
  note: { backgroundColor: colors.goldLight, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: 'rgba(234,128,35,.5)' },
});
