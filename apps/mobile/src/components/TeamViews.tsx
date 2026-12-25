import type React from 'react';
import { CHIP_INFO, type Chip } from '@kiwanja/core';
import {
  activeChip,
  applyFormation,
  fixtureLabel,
  type ChipState,
  canSwap,
  colors,
  currentFormation,
  draftFromSquad,
  lineupChanged,
  lineupIssues,
  lineupPayload,
  makeCaptain,
  makeViceCaptain,
  price,
  shortName,
  swap,
  useFantasyMutations,
  useMeta,
  type LineupDraft,
  type LivePick,
  type MyTeamResponse,
  type TeamGameweekView,
} from '@kiwanja/client';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { alertOf, ChipsBar, difficultyStyle, DifficultyKey, groupByPosition, PlayerCardHeader, SquadList, ViewToggle, type ListRow } from './MyTeamParts';
import { Pitch, type PitchSlot } from './Pitch';
import { Button, Card, Divider, Empty, ErrorView, Notice, Row, Sheet, type } from './ui';

// ---------------------------------------------------------------------------------------
// Gameweek points

export function PointsView({ view }: { view: TeamGameweekView }) {
  const [sel, setSel] = useState<LivePick | null>(null);
  const toSlot = (p: LivePick): PitchSlot => ({
    key: p.playerId,
    position: p.position,
    name: p.player.lastName,
    club: p.player.club,
    caption: `${p.counted ? p.teamPoints : p.provisionalPoints}${p.confirmedPoints !== p.provisionalPoints ? ` (${p.confirmedPoints * (p.multiplier || 1)}✓)` : ''}`,
    captionTone: p.confirmedPoints !== p.provisionalPoints ? 'pending' : 'normal',
    badge: p.isCaptain ? 'C' : p.isViceCaptain ? 'V' : null,
    muted: !p.counted,
    tag: p.subbedIn ? { label: 'IN', color: colors.win } : p.subbedOut ? { label: 'OUT', color: colors.clay } : undefined,
  });
  const [mode, setMode] = useState<'pitch' | 'list'>('pitch');
  const sorted = [...view.picks].sort((a, b) => a.slot - b.slot);
  const onPitch = sorted.filter((p) => p.counted || (p.slot <= 11 && !p.subbedOut));
  const onBench = sorted.filter((p) => !onPitch.includes(p));
  const captainId = view.picks.find((p) => p.isCaptain)?.playerId;
  const chip = view.chip ? CHIP_INFO[view.chip] : null;
  const select = (k: string) => setSel(view.picks.find((p) => p.playerId === k) ?? null);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={styles.bigScore}>
          <Text style={styles.bigLabel}>Points</Text>
          <Text style={styles.bigValue}>{view.score?.net ?? 0}</Text>
          {view.score?.transferCost ? <Text style={{ color: 'rgba(255,255,255,.7)', fontSize: 11 }}>after -{view.score.transferCost} hit</Text> : null}
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <MiniStat label="Average" value={view.average ?? '-'} />
            <MiniStat label="Highest" value={view.highest ?? '-'} />
          </View>
          <MiniStat label="Gameweek rank" value={view.gameweekRank ? `#${view.gameweekRank}` : '-'} />
        </View>
      </View>
      {chip ? <Notice tone="ok">{chip.label} played this gameweek.</Notice> : null}
      <Row style={{ justifyContent: 'flex-end' }}>
        <ViewToggle value={mode} onChange={setMode} />
      </Row>
      {mode === 'pitch' ? (
        <Pitch starters={onPitch.map(toSlot)} bench={onBench.map(toSlot)} onSelect={select} />
      ) : (
        <SquadList
          groups={[
            { title: 'Starters', rows: onPitch.map((p) => ({ key: p.playerId, player: p.player, badge: p.isCaptain ? 'C' : p.isViceCaptain ? 'V' : null, right: p.teamPoints })) },
            { title: 'Substitutes', rows: onBench.map((p) => ({ key: p.playerId, player: p.player, right: p.provisionalPoints, muted: true })) },
          ]}
          onSelect={select}
        />
      )}
      <Card>
        <Text style={type.h2}>How the points add up</Text>
        <Text style={[type.small, { marginTop: 4, marginBottom: 8 }]}>Points appear as soon as an analyst logs an event. Numbers with ✓ are confirmed by a second analyst. Tap a player for details.</Text>
        {view.autoSubs.length > 0 && <Notice tone="ok">{view.autoSubs.length} automatic substitution(s) applied.</Notice>}
        {view.multiplierTo && captainId !== view.multiplierTo && <Notice tone="warn">Your captain did not play: the vice-captain gets the armband.</Notice>}
        {view.picks
          .filter((p) => p.counted)
          .sort((a, b) => b.teamPoints - a.teamPoints)
          .map((p) => (
            <Pressable key={p.playerId} onPress={() => setSel(p)} style={styles.lineRow}>
              <Text style={[type.body, { flex: 1 }]} numberOfLines={1}>
                {shortName(p.player)}
                {p.multiplier > 1 ? `  ×${p.multiplier}` : ''}
              </Text>
              <Text style={styles.pts}>{p.teamPoints}</Text>
            </Pressable>
          ))}
        {!!view.score?.transferCost && (
          <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
            <Text style={{ color: colors.clay }}>Transfer hits</Text>
            <Text style={{ color: colors.clay, fontWeight: '800' }}>-{view.score.transferCost}</Text>
          </Row>
        )}
      </Card>
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? `${sel.player.firstName} ${sel.player.lastName}` : ''}>
        {sel && <PointsBreakdown pick={sel} onClose={() => setSel(null)} />}
      </Sheet>
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <View style={styles.mini}>
      <Text style={styles.miniValue}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

function PointsBreakdown({ pick, onClose }: { pick: LivePick; onClose: () => void }) {
  return (
    <ScrollView contentContainerStyle={{ gap: 12 }}>
      {pick.breakdown.length === 0 && <Empty title="No match yet">Points appear when this player's match kicks off.</Empty>}
      {pick.breakdown.map((b) => {
        const codes = [...new Set([...b.provisional, ...b.confirmed].map((l) => l.code))];
        return (
          <Card key={b.fixtureId} style={{ padding: 12 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={type.small}>Match: {b.fixtureStatus.replace('_', ' ').toLowerCase()}</Text>
              <Pressable
                onPress={() => {
                  onClose();
                  router.push(`/match/${b.fixtureId}`);
                }}
              >
                <Text style={{ color: colors.pitch, fontWeight: '700', fontSize: 12 }}>Match centre</Text>
              </Pressable>
            </Row>
            <Row style={styles.tableHead}>
              <Text style={[type.label, { flex: 1 }]}>Rule</Text>
              <Text style={[type.label, styles.cell]}>Stat</Text>
              <Text style={[type.label, styles.cell]}>Live</Text>
              <Text style={[type.label, styles.cell]}>✓</Text>
            </Row>
            {codes.map((code) => {
              const p = b.provisional.find((l) => l.code === code);
              const c = b.confirmed.find((l) => l.code === code);
              return (
                <Row key={code} style={{ paddingVertical: 4 }}>
                  <Text style={[type.body, { flex: 1 }]}>{(p ?? c)!.label}</Text>
                  <Text style={[type.body, styles.cell]}>{(p ?? c)!.value}</Text>
                  <Text style={[type.body, styles.cell, { fontWeight: '800' }]}>{p?.points ?? 0}</Text>
                  <Text style={[type.body, styles.cell, { color: colors.pitch }]}>{c?.points ?? 0}</Text>
                </Row>
              );
            })}
          </Card>
        );
      })}
      <View style={styles.totalBar}>
        <Text style={{ color: colors.white }}>
          Total{pick.multiplier > 1 ? ` (captain ×${pick.multiplier})` : ''}
          {!pick.counted ? ' · on the bench' : ''}
        </Text>
        <Text style={{ color: colors.white, fontWeight: '800', fontSize: 18 }}>{pick.counted ? pick.teamPoints : pick.provisionalPoints}</Text>
      </View>
      <Button
        variant="ghost"
        title="Player profile"
        onPress={() => {
          onClose();
          router.push(`/player/${pick.playerId}`);
        }}
      />
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------------------
// Pick team: armbands, substitutions and formation (all logic shared with the web app)

export function PickTeam({ data }: { data: MyTeamResponse }) {
  const { data: meta } = useMeta();
  const rules = meta!.rules;
  const { saveLineup, setChip } = useFantasyMutations();
  const initial = useMemo(() => draftFromSquad(data.squad), [data.squad]);
  const [draft, setDraft] = useState<LineupDraft[]>(initial);
  const [sel, setSel] = useState<string | null>(null);
  const [swapFrom, setSwapFrom] = useState<string | null>(null);
  const [mode, setMode] = useState<'pitch' | 'list'>('pitch');
  const [chipAsk, setChipAsk] = useState<ChipState | null>(null);
  useEffect(() => setDraft(initial), [initial]);
  const n = rules.squad.startersCount;
  const issues = lineupIssues(draft, rules);
  const dirty = lineupChanged(draft, initial);
  const formation = currentFormation(draft, rules);
  const selected = draft.find((d) => d.playerId === sel);
  const active = activeChip(data.chips);

  const onSelect = (id: string) => {
    if (swapFrom) {
      if (id !== swapFrom) setDraft(swap(draft, swapFrom, id, rules));
      setSwapFrom(null);
      return;
    }
    setSel(id);
  };
  const onChip = (c: ChipState) => {
    if (c.chip === 'WILDCARD') return c.status === 'AVAILABLE' ? router.push('/transfers') : undefined;
    if (c.status === 'ACTIVE') return setChip.mutate({ chip: c.chip, active: false });
    if (c.status === 'AVAILABLE') setChipAsk(c);
  };
  const canSwapTo = (id: string) => !!swapFrom && swapFrom !== id && canSwap(draft, swapFrom, id, rules);
  const toSlot = (d: LineupDraft): PitchSlot => {
    const fx = d.nextFixtures?.[0];
    return {
      key: d.playerId,
      position: d.position,
      name: d.player.lastName || d.player.firstName,
      club: d.player.club,
      caption: fx ? fixtureLabel(fx) : d.nextOpponent ?? price(d.player.price),
      captionColor: difficultyStyle(fx?.difficulty),
      badge: d.isCaptain ? 'C' : d.isViceCaptain ? 'V' : null,
      highlighted: swapFrom === d.playerId || canSwapTo(d.playerId),
      muted: !!swapFrom && swapFrom !== d.playerId && !canSwapTo(d.playerId),
      alert: alertOf(d.player),
    };
  };
  const toRow = (d: LineupDraft): ListRow => ({
    key: d.playerId,
    player: d.player,
    badge: d.isCaptain ? 'C' : d.isViceCaptain ? 'V' : null,
    fixtures: d.nextFixtures,
    highlighted: swapFrom === d.playerId || canSwapTo(d.playerId),
    muted: !!swapFrom && swapFrom !== d.playerId && !canSwapTo(d.playerId),
  });
  const sorted = [...draft].sort((a, b) => a.slot - b.slot);

  return (
    <View style={{ gap: 12 }}>
      <ChipsBar chips={data.chips} onPress={onChip} busy={setChip.isPending ? setChip.variables?.chip : null} />
      {active ? <Notice tone="ok">{`${active.label} is active. ${active.help}`}</Notice> : null}
      {active?.chip === 'FREE_HIT' ? <Button variant="dark" icon="repeat" title="Make your Free Hit transfers" onPress={() => router.push('/transfers')} /> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {rules.formations.map((f) => (
          <Pressable key={f} onPress={() => setDraft(applyFormation(draft, f, rules))} style={[styles.formation, f === formation && { backgroundColor: colors.pitch, borderColor: colors.pitch }]}>
            <Text style={[styles.formationText, f === formation && { color: colors.white }]}>{f}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {swapFrom ? (
        <Row style={styles.swapBar}>
          <Text style={{ flex: 1, fontSize: 13 }}>Tap a highlighted player to swap.</Text>
          <Pressable onPress={() => setSwapFrom(null)}>
            <Text style={{ fontWeight: '800' }}>Cancel</Text>
          </Pressable>
        </Row>
      ) : (
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={[type.small, { flex: 1 }]}>Tap a player for captain or substitution.</Text>
          <ViewToggle value={mode} onChange={setMode} />
        </Row>
      )}
      {mode === 'pitch' ? (
        <Pitch starters={sorted.filter((d) => d.slot <= n).map(toSlot)} bench={sorted.filter((d) => d.slot > n).map(toSlot)} onSelect={onSelect} benchLabel={active?.chip === 'BENCH_BOOST' ? 'Bench Boost: all four count' : 'Substitutes (in order)'} />
      ) : (
        <SquadList
          groups={[...groupByPosition(sorted.filter((d) => d.slot <= n).map(toRow)), { title: 'Substitutes', rows: sorted.filter((d) => d.slot > n).map(toRow) }]}
          onSelect={onSelect}
        />
      )}
      <DifficultyKey />
      {issues.map((i) => (
        <Notice key={i.message} tone="warn">
          {i.message}
        </Notice>
      ))}
      <ErrorView error={saveLineup.error ?? setChip.error} />
      {saveLineup.isSuccess && !dirty && <Notice tone="ok">Team saved for {data.nextGameweek?.name}.</Notice>}
      <Button title={saveLineup.isPending ? 'Saving…' : 'Save your team'} disabled={!dirty || issues.length > 0} loading={saveLineup.isPending} onPress={() => saveLineup.mutate(lineupPayload(draft))} />
      {dirty && <Button variant="ghost" title="Discard changes" onPress={() => setDraft(initial)} />}

      <Sheet open={!!selected} onClose={() => setSel(null)} title={selected ? `${selected.player.firstName} ${selected.player.lastName}` : ''}>
        {selected && (
          <View style={{ gap: 8 }}>
            <PlayerCardHeader player={selected.player} fixtures={selected.nextFixtures} />
            <Button variant="dark" icon="swap-horizontal" title={selected.slot > n ? 'Substitute (bring on or reorder)' : 'Substitute'} onPress={() => (setSwapFrom(selected.playerId), setSel(null))} />
            <Row>
              <Button style={{ flex: 1 }} variant="gold" title={selected.isCaptain ? 'Captain' : 'Make captain'} disabled={selected.slot > n || selected.isCaptain} onPress={() => (setDraft(makeCaptain(draft, selected.playerId)), setSel(null))} />
              <Button style={{ flex: 1 }} variant="ghost" title={selected.isViceCaptain ? 'Vice-captain' : 'Make vice'} disabled={selected.slot > n || selected.isViceCaptain} onPress={() => (setDraft(makeViceCaptain(draft, selected.playerId)), setSel(null))} />
            </Row>
            <Divider />
            <Button variant="ghost" icon="information-circle-outline" title="View full profile" onPress={() => (setSel(null), router.push(`/player/${selected.playerId}`))} />
            <Button variant="ghost" icon="git-compare-outline" title="Compare with another player" onPress={() => (setSel(null), router.push({ pathname: '/compare', params: { a: selected.playerId } }))} />
          </View>
        )}
      </Sheet>
      <Sheet open={!!chipAsk} onClose={() => setChipAsk(null)} title={chipAsk ? `Play ${chipAsk.label}?` : ''}>
        {chipAsk && (
          <View style={{ gap: 10 }}>
            <Text style={type.body}>{chipAsk.help}</Text>
            <Text style={type.small}>It will be used in {data.nextGameweek?.name}. You can cancel it before the deadline. Each chip can be played once a season, and only one chip per gameweek.</Text>
            <ErrorView error={setChip.error} />
            <Button variant="gold" title={`Play ${chipAsk.label}`} loading={setChip.isPending} onPress={() => setChip.mutate({ chip: chipAsk.chip as Chip, active: true }, { onSuccess: () => setChipAsk(null) })} />
          </View>
        )}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  lineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  pts: { fontWeight: '800', fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  tableHead: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, paddingBottom: 4 },
  cell: { width: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
  totalBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.ink, borderRadius: 14, padding: 14 },
  formation: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  formationText: { fontWeight: '800', fontSize: 13, color: colors.ink },
  swapBar: { backgroundColor: colors.goldLight, borderRadius: 12, padding: 12 },
  bigScore: { flex: 1, backgroundColor: colors.pitch, borderRadius: 18, padding: 14, justifyContent: 'center' },
  bigLabel: { color: colors.gold, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  bigValue: { color: colors.white, fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] },
  mini: { flex: 1, backgroundColor: colors.white, borderRadius: 14, paddingVertical: 8, alignItems: 'center' },
  miniValue: { fontSize: 20, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  miniLabel: { fontSize: 10, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
});
