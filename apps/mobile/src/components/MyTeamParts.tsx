/** Pieces shared by Pick Team, Points and Transfers on mobile: chips bar, fixture pills, list view, player card. */
import { availabilityLevel, availabilityText } from '@kiwanja/core';
import { chipStatusText, chipTone, colors, DIFFICULTY_COLORS, POSITION_LABEL, POSITIONS, price, type ChipState, type Player, type UpcomingFixture } from '@kiwanja/client';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AvailabilityFlag } from './Availability';
import { ClubCrest, Shirt } from './brand';
import { Ionicons, type IconName } from './ui';

export const difficultyStyle = (d: number | undefined) => (d ? { bg: DIFFICULTY_COLORS[d].bg, fg: DIFFICULTY_COLORS[d].fg } : undefined);
export const alertOf = (p: Player) => {
  const l = availabilityLevel(p);
  return l === 'none' ? null : l;
};

export function FixturePills({ fixtures, max = 3, big }: { fixtures?: UpcomingFixture[]; max?: number; big?: boolean }) {
  if (!fixtures?.length) return <Text style={{ fontSize: 11, color: colors.muted }}>No fixture</Text>;
  return (
    <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>
      {fixtures.slice(0, max).map((f, i) => (
        <View key={i} style={[s.pill, big && { paddingHorizontal: 8, paddingVertical: 4 }, { backgroundColor: DIFFICULTY_COLORS[f.difficulty].bg }]}>
          <Text style={[s.pillText, big && { fontSize: 12 }, { color: DIFFICULTY_COLORS[f.difficulty].fg }]}>
            {f.opponent} ({f.home ? 'H' : 'A'})
          </Text>
        </View>
      ))}
    </View>
  );
}

const CHIP_ICON: Record<string, IconName> = { WILDCARD: 'repeat', FREE_HIT: 'flash-outline', BENCH_BOOST: 'layers-outline', TRIPLE_CAPTAIN: 'star-outline' };

/** Wildcard, Free Hit, Bench Boost and Triple Captain cards, each with its state and a Play / Cancel button. */
export function ChipsBar({ chips, onPress, busy }: { chips: ChipState[] | undefined; onPress: (c: ChipState) => void; busy?: string | null }) {
  if (!chips?.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {chips.map((c) => {
        const tone = chipTone(c);
        const actionable = c.status === 'AVAILABLE' || (c.status === 'ACTIVE' && c.chip !== 'WILDCARD');
        return (
          <Pressable
            key={c.chip}
            onPress={() => onPress(c)}
            accessibilityRole="button"
            accessibilityLabel={`${c.label}: ${chipStatusText(c)}`}
            style={[s.chip, tone === 'active' && { backgroundColor: colors.gold, borderColor: colors.gold }, tone === 'off' && { backgroundColor: colors.faint, borderColor: 'transparent' }]}
          >
            <View style={[s.chipIcon, tone === 'active' ? { backgroundColor: colors.ink } : tone === 'available' ? { backgroundColor: colors.pitchLight } : { backgroundColor: colors.faint }]}>
              <Ionicons name={CHIP_ICON[c.chip]} size={18} color={tone === 'active' ? colors.gold : tone === 'available' ? colors.pitch : colors.muted} />
            </View>
            <Text style={[s.chipLabel, tone === 'off' && { color: colors.muted }]} numberOfLines={1}>
              {c.label}
            </Text>
            {actionable ? (
              <View style={s.chipBtn}>
                <Text style={s.chipBtnText}>{busy === c.chip ? '…' : c.status === 'ACTIVE' ? 'Cancel' : chipStatusText(c)}</Text>
              </View>
            ) : (
              <Text style={s.chipState}>{chipStatusText(c)}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export function ViewToggle({ value, onChange }: { value: 'pitch' | 'list'; onChange: (v: 'pitch' | 'list') => void }) {
  return (
    <View style={s.toggle}>
      {(['pitch', 'list'] as const).map((v) => (
        <Pressable key={v} onPress={() => onChange(v)} style={[s.toggleBtn, value === v && s.toggleOn]} accessibilityRole="tab" accessibilityState={{ selected: value === v }}>
          <Ionicons name={v === 'pitch' ? 'grid-outline' : 'list'} size={13} color={value === v ? colors.ink : colors.muted} />
          <Text style={[s.toggleText, value === v && { color: colors.ink }]}>{v === 'pitch' ? 'Pitch' : 'List'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export interface ListRow {
  key: string;
  player: Player;
  badge?: 'C' | 'V' | null;
  fixtures?: UpcomingFixture[];
  right?: ReactNode;
  muted?: boolean;
  highlighted?: boolean;
  isNew?: boolean;
}

export const groupByPosition = <T extends { player: Player }>(rows: T[]) => POSITIONS.map((pos) => ({ title: POSITION_LABEL[pos], rows: rows.filter((r) => r.player.position === pos) })).filter((g) => g.rows.length);

/** List view: grouped rows with price, points and the next fixtures. */
export function SquadList({ groups, onSelect }: { groups: { title: string; rows: ListRow[] }[]; onSelect?: (key: string) => void }) {
  return (
    <View style={s.list}>
      {groups.map((g) => (
        <View key={g.title}>
          <View style={s.listHead}>
            <Text style={[s.listHeadText, { flex: 1 }]}>{g.title}</Text>
            <Text style={[s.listHeadText, { width: 50, textAlign: 'right' }]}>Price</Text>
            <Text style={[s.listHeadText, { width: 36, textAlign: 'right' }]}>Pts</Text>
          </View>
          {g.rows.map((r) => (
            <Pressable key={r.key} onPress={() => onSelect?.(r.key)} style={[s.listRow, r.muted && { opacity: 0.4 }, r.highlighted && { backgroundColor: colors.goldLight }]}>
              <ClubCrest club={r.player.club} size={26} />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Text style={s.listName} numberOfLines={1}>
                    {r.player.lastName || r.player.firstName}
                  </Text>
                  {r.badge ? (
                    <View style={[s.badge, { backgroundColor: r.badge === 'C' ? colors.gold : colors.ink }]}>
                      <Text style={[s.badgeText, { color: r.badge === 'C' ? colors.ink : colors.white }]}>{r.badge}</Text>
                    </View>
                  ) : null}
                  {r.isNew ? <Text style={s.newTag}>NEW</Text> : null}
                  <AvailabilityFlag player={r.player} />
                </View>
                <FixturePills fixtures={r.fixtures} />
              </View>
              <Text style={[s.num, { width: 50 }]}>{price(r.player.price)}</Text>
              <Text style={[s.num, { width: 36, fontWeight: '800' }]}>{r.right ?? r.player.stats?.totalPoints ?? 0}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

/** The top of the player sheet: shirt, name, club, four key numbers and the next fixtures. */
export function PlayerCardHeader({ player, fixtures }: { player: Player; fixtures?: UpcomingFixture[] }) {
  const level = availabilityLevel(player);
  const note = availabilityText(player);
  return (
    <View style={{ gap: 10 }}>
      <View style={s.cardTop}>
        <Shirt primary={player.club.primaryColor} secondary={player.club.secondaryColor} gk={player.position === 'GK'} size={48} />
        <View style={{ flex: 1 }}>
          <Text style={s.cardEyebrow}>
            {player.position} · {player.club.name}
          </Text>
          <Text style={s.cardName} numberOfLines={1}>
            {player.firstName} {player.lastName}
          </Text>
        </View>
      </View>
      {note ? (
        <View style={[s.note, { backgroundColor: level === 'red' ? colors.clay : level === 'amber' ? '#FBBF24' : colors.paper }]}>
          <Text style={{ color: level === 'red' ? colors.white : colors.ink, fontWeight: '600', fontSize: 13 }}>{note}</Text>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[
          ['Price', price(player.price)],
          ['Form', String(player.stats?.form ?? 0)],
          ['Total pts', String(player.stats?.totalPoints ?? 0)],
          ['Selected', `${player.stats?.selectedByPct ?? 0}%`],
        ].map(([l, v]) => (
          <View key={l} style={s.kpi}>
            <Text style={s.kpiValue}>{v}</Text>
            <Text style={s.kpiLabel}>{l}</Text>
          </View>
        ))}
      </View>
      {fixtures?.length ? (
        <View style={{ gap: 4 }}>
          <Text style={s.kpiLabel}>Next fixtures</Text>
          <FixturePills fixtures={fixtures} big />
        </View>
      ) : null}
    </View>
  );
}

export function DifficultyKey() {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      <Text style={{ fontSize: 11, color: colors.muted, fontWeight: '700' }}>Difficulty</Text>
      {[1, 2, 3, 4, 5].map((d) => (
        <View key={d} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: DIFFICULTY_COLORS[d].bg }} />
          <Text style={{ fontSize: 11, color: colors.muted }}>{DIFFICULTY_COLORS[d].label}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  pill: { borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
  pillText: { fontSize: 10, fontWeight: '800' },
  chip: { flexGrow: 1, flexBasis: '45%', alignItems: 'center', gap: 5, padding: 10, borderRadius: 16, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  chipIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  chipLabel: { fontSize: 12, fontWeight: '800', color: colors.ink },
  chipBtn: { backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  chipBtnText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  chipState: { fontSize: 11, fontWeight: '700', color: colors.muted },
  toggle: { flexDirection: 'row', backgroundColor: colors.faint, borderRadius: 999, padding: 3 },
  toggleBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  toggleOn: { backgroundColor: colors.white },
  toggleText: { fontSize: 12, fontWeight: '800', color: colors.muted },
  list: { backgroundColor: colors.white, borderRadius: 18, overflow: 'hidden' },
  listHead: { flexDirection: 'row', backgroundColor: colors.ink, paddingHorizontal: 12, paddingVertical: 7 },
  listHeadText: { color: 'rgba(255,255,255,.7)', fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  listName: { fontSize: 14, fontWeight: '700', color: colors.ink, flexShrink: 1 },
  badge: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 9, fontWeight: '900' },
  newTag: { fontSize: 9, fontWeight: '900', color: colors.winDark, backgroundColor: colors.winLight, paddingHorizontal: 4, borderRadius: 4, overflow: 'hidden' },
  num: { textAlign: 'right', fontSize: 13, color: colors.ink, fontVariant: ['tabular-nums'] },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.ink, borderRadius: 16, padding: 12 },
  cardEyebrow: { color: colors.gold, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  cardName: { color: colors.white, fontSize: 18, fontWeight: '800' },
  note: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  kpi: { flex: 1, alignItems: 'center', backgroundColor: colors.paper, borderRadius: 12, paddingVertical: 8 },
  kpiValue: { fontSize: 15, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
});
