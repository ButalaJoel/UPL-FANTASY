import { addToPlan, autoPickPlan, colors, dateTime, emptyPlan, openSlotCount, planAddBlocker, planPairs, planSlots, planSquad, POSITION_LABEL, previewTransfers, price, toggleRemove, useFantasyMutations, useMeta, useMyTeam, usePlayers, useTransferHistory, type Player, type TransferPlan, type TransferPreview } from '@kiwanja/client';
import type { Position } from '@kiwanja/core';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { alertOf, FixturePills, groupByPosition, PlayerCardHeader, SquadList, ViewToggle } from '@/components/MyTeamParts';
import { Pitch, type PitchSlot } from '@/components/Pitch';
import { PlayerMarket } from '@/components/PlayerMarket';
import { Button, Card, Chip, Empty, ErrorView, Ionicons, Loading, Notice, Row, Screen, SectionTitle, Sheet, type } from '@/components/ui';

/** Auto pick favours form, then season points, then price (same as the web). */
const pickScore = (p: Player) => (p.stats?.form ?? 0) * 3 + (p.stats?.totalPoints ?? 0) + p.price / 100;

export default function Transfers() {
  const { data: meta } = useMeta();
  const { data, isLoading } = useMyTeam();
  const pool = usePlayers({});
  const history = useTransferHistory();
  const { makeTransfers } = useFantasyMutations();
  const [plan, setPlan] = useState<TransferPlan<Player>>(emptyPlan());
  const [sel, setSel] = useState<Player | null>(null);
  const [shopFor, setShopFor] = useState<Position | null>(null);
  const [mode, setMode] = useState<'pitch' | 'list'>('pitch');
  const [wildcard, setWildcard] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [preview, setPreview] = useState<TransferPreview | null>(null);
  const pairs = planPairs(plan);
  const body = useMemo(() => ({ transfers: pairs.map((p) => ({ outId: p.out.id, inId: p.in.id })), useWildcard: wildcard }), [JSON.stringify(pairs.map((p) => [p.out.id, p.in.id])), wildcard]);

  useEffect(() => {
    if (!body.transfers.length) return setPreview(null);
    const ctrl = new AbortController();
    previewTransfers(body, ctrl.signal).then(setPreview).catch(() => undefined);
    return () => ctrl.abort();
  }, [body]);

  if (isLoading || !meta) return <Loading />;
  if (!data?.team) return <Screen><Empty title="Create your team first" /><Button title="Pick your squad" onPress={() => router.replace('/create-team')} /></Screen>;
  if (!data.nextGameweek) return <Screen><Empty title="No upcoming gameweek">Transfers open again when the next gameweek is scheduled.</Empty></Screen>;

  const rules = meta.rules;
  const info = data.transfersInfo;
  const squad = data.squad.map((s) => s.player);
  const after = planSquad(squad, plan, data.team.bank);
  const empties = openSlotCount(plan);
  const wcActive = wildcard || info.wildcardActive;
  const freeLeft = info.unlimited || wcActive || info.freeHitActive ? '∞' : String(Math.max(0, info.freeTransfers - pairs.length));
  const cost = preview?.cost ?? 0;
  const fixturesOf = (p: Player) => data.upcoming?.[p.clubId] ?? data.squad.find((s) => s.playerId === p.id)?.nextFixtures;
  const slots = planSlots(squad, plan);
  const toSlot = (s: (typeof slots)[number]): PitchSlot =>
    s.player
      ? { key: s.key, position: s.position, name: s.player.lastName || s.player.firstName, club: s.player.club, caption: price(s.player.price), isNew: s.isNew, alert: alertOf(s.player) }
      : { key: s.key, position: s.position, empty: true, caption: 'Add' };
  const onSlot = (key: string) => {
    const s = slots.find((x) => x.key === key)!;
    if (s.player) setSel(s.player);
    else setShopFor(s.position);
  };

  return (
    <Screen>
      <Text style={type.small}>
        {data.nextGameweek.name} · deadline {dateTime(data.nextGameweek.deadlineAt)}
      </Text>
      <View style={styles.bar}>
        <View style={{ flexDirection: 'row' }}>
          <BarStat label="Free" value={freeLeft} />
          <BarStat label="Cost" value={cost ? `-${cost} pts` : '0 pts'} bad={!!cost} />
          <BarStat label="Money left" value={price(after.bank)} bad={after.bank < 0} />
          <BarStat label="Players" value={`${rules.squad.size - empties}/${rules.squad.size}`} />
        </View>
        <Row style={{ marginTop: 10 }}>
          {info.freeHitActive ? null : <Switch value={wcActive} disabled={info.wildcardActive || info.wildcardsLeft <= 0} onValueChange={setWildcard} trackColor={{ true: colors.gold }} />}
          <Text style={{ color: colors.white, fontWeight: '700', fontSize: 12, flex: 1 }}>{info.freeHitActive ? 'Free Hit active' : `Wildcard ${info.wildcardActive ? 'active' : `(${info.wildcardsLeft} left)`}`}</Text>
          <Pressable onPress={() => setPlan(autoPickPlan(squad, data.team!.bank, plan, pool.data?.players ?? [], rules, pickScore))} disabled={!empties} style={[styles.barBtn, !empties && { opacity: 0.4 }]}>
            <Ionicons name="sparkles-outline" size={13} color={colors.white} />
            <Text style={styles.barBtnText}>Auto pick</Text>
          </Pressable>
          <Pressable onPress={() => setPlan(emptyPlan())} disabled={!plan.removed.length} style={[styles.barBtn, !plan.removed.length && { opacity: 0.4 }]}>
            <Ionicons name="refresh" size={13} color={colors.white} />
            <Text style={styles.barBtnText}>Reset</Text>
          </Pressable>
        </Row>
      </View>
      {empties > 0 ? <Notice tone="info">{`Tap the empty ${empties === 1 ? 'place' : 'places'} to pick a replacement, or use Auto pick.`}</Notice> : null}
      {preview?.issues.map((i) => (
        <Notice key={i.message} tone="warn">
          {i.message}
        </Notice>
      ))}
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={[type.small, { flex: 1 }]}>Tap a player to remove them.</Text>
        <ViewToggle value={mode} onChange={setMode} />
      </Row>
      {mode === 'pitch' ? (
        <Pitch starters={slots.map(toSlot)} onSelect={onSlot} />
      ) : (
        <SquadList groups={groupByPosition(after.players.map((p) => ({ key: p.id, player: p, fixtures: fixturesOf(p), isNew: plan.added.some((x) => x.id === p.id) })))} onSelect={(k) => setSel(after.players.find((p) => p.id === k) ?? null)} />
      )}
      {mode === 'list' && empties > 0
        ? slots
            .filter((s) => !s.player)
            .map((s) => <Button key={s.key} variant="ghost" icon="add" title={`Choose a ${POSITION_LABEL[s.position].replace(/s$/, '').toLowerCase()}`} onPress={() => setShopFor(s.position)} />)
        : null}
      <Button variant="gold" title={`Make transfers${pairs.length ? ` (${pairs.length})` : ''}`} disabled={!pairs.length || empties > 0 || !!preview?.issues.length} onPress={() => setConfirm(true)} />

      {plan.removed.length > 0 && (
        <Card>
          <SectionTitle>This gameweek's transfers</SectionTitle>
          {plan.removed.map((out) => {
            const pair = pairs.find((x) => x.out.id === out.id);
            return (
              <Row key={out.id} style={{ paddingVertical: 6 }}>
                <Text style={{ flex: 1, color: colors.clay }} numberOfLines={1}>
                  {out.lastName || out.firstName}
                </Text>
                <Ionicons name="arrow-forward" size={16} color={colors.muted} />
                <Text style={{ flex: 1, textAlign: 'right', color: pair ? colors.winDark : colors.muted, fontWeight: '800' }} numberOfLines={1}>
                  {pair ? pair.in.lastName || pair.in.firstName : `Choose a ${out.position}`}
                </Text>
                <Pressable onPress={() => setPlan(toggleRemove(plan, out))} hitSlop={10} accessibilityLabel="Undo">
                  <Ionicons name="arrow-undo" size={18} color={colors.muted} />
                </Pressable>
              </Row>
            );
          })}
        </Card>
      )}

      <Card>
        <SectionTitle>Transfer history</SectionTitle>
        {history.data?.length ? (
          history.data.map((h) => (
            <Row key={h.id} style={{ paddingVertical: 5 }}>
              <Text style={styles.pos}>GW{h.gameweek.number}</Text>
              <Text style={{ flex: 1 }} numberOfLines={1}>
                <Text style={{ color: colors.clay }}>{h.playerOut.lastName}</Text> → <Text style={{ fontWeight: '800' }}>{h.playerIn.lastName}</Text>
              </Text>
              {h.isFreeHit ? <Chip label="FH" color={colors.goldLight} /> : h.isWildcard ? <Chip label="WC" color={colors.goldLight} /> : h.cost ? <Chip label={`-${h.cost}`} color={colors.clayLight} textColor={colors.clay} /> : null}
            </Row>
          ))
        ) : (
          <Text style={type.small}>No transfers yet.</Text>
        )}
      </Card>

      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? `${sel.firstName} ${sel.lastName}` : ''}>
        {sel && (
          <View style={{ gap: 10 }}>
            <PlayerCardHeader player={sel} fixtures={fixturesOf(sel)} />
            <Button
              variant="dark"
              icon={plan.added.some((x) => x.id === sel.id) ? 'arrow-undo' : 'trash-outline'}
              title={plan.added.some((x) => x.id === sel.id) ? 'Undo this signing' : `Remove (sells for ${price(sel.price)})`}
              onPress={() => {
                setPlan(toggleRemove(plan, sel));
                setSel(null);
              }}
            />
            <Button variant="ghost" title="View full profile" onPress={() => (setSel(null), router.push(`/player/${sel.id}`))} />
          </View>
        )}
      </Sheet>

      <Sheet open={!!shopFor} onClose={() => setShopFor(null)} title={shopFor ? `Choose ${POSITION_LABEL[shopFor].toLowerCase()} · ${price(after.bank)} to spend` : ''} tall>
        <View style={{ flex: 1 }}>
          {shopFor && (
            <PlayerMarket
              lockedPosition={shopFor}
              extra={(p) => <FixturePills fixtures={fixturesOf(p)} />}
              action={(p) => {
                const reason = planAddBlocker(squad, data.team!.bank, plan, p, rules);
                return (
                  <Button
                    small
                    style={{ width: 84 }}
                    title={reason ?? 'Add'}
                    disabled={!!reason}
                    onPress={() => {
                      setPlan(addToPlan(plan, p));
                      setShopFor(null);
                    }}
                  />
                );
              }}
            />
          )}
        </View>
      </Sheet>

      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Confirm transfers">
        <View style={{ gap: 10 }}>
          {pairs.map((t) => (
            <View key={t.out.id} style={styles.pair}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.pairTag, { color: colors.clay }]}>OUT</Text>
                <Text style={type.h3}>{t.out.lastName || t.out.firstName}</Text>
                <Text style={type.small}>{price(t.out.price)}</Text>
              </View>
              <Ionicons name="arrow-forward" size={18} color={colors.muted} />
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={[styles.pairTag, { color: colors.winDark }]}>IN</Text>
                <Text style={type.h3}>{t.in.lastName || t.in.firstName}</Text>
                <Text style={type.small}>{price(t.in.price)}</Text>
              </View>
            </View>
          ))}
          <Row>
            <View style={styles.sum}>
              <Text style={styles.sumLabel}>Points cost</Text>
              <Text style={styles.sumValue}>{preview?.cost ? `-${preview.cost}` : '0'}</Text>
            </View>
            <View style={styles.sum}>
              <Text style={styles.sumLabel}>Money left</Text>
              <Text style={styles.sumValue}>{price(preview?.bankAfter ?? after.bank)}</Text>
            </View>
          </Row>
          {preview?.wildcard && !info.wildcardActive ? <Notice tone="ok">Your Wildcard will be played: all transfers this gameweek are free.</Notice> : null}
          {preview?.freeHit ? <Notice tone="ok">{`Free Hit: these signings play ${data.nextGameweek.name} only. After the deadline your saved squad comes back.`}</Notice> : null}
          {preview?.cost ? <Notice tone="warn">{`Each transfer over your free ones costs ${info.hitCost} points.`}</Notice> : null}
          <ErrorView error={makeTransfers.error} />
          <Button
            title="Confirm transfers"
            loading={makeTransfers.isPending}
            onPress={() =>
              makeTransfers.mutate(body, {
                onSuccess: () => {
                  setPlan(emptyPlan());
                  setWildcard(false);
                  setConfirm(false);
                },
              })
            }
          />
        </View>
      </Sheet>
    </Screen>
  );
}

function BarStat({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={styles.barLabel}>{label}</Text>
      <Text style={[styles.barValue, bad && { color: '#FCA5A5' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.ink, borderRadius: 18, padding: 12 },
  barLabel: { color: colors.gold, fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  barValue: { color: colors.white, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  barBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,.12)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  barBtnText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  pos: { width: 40, fontSize: 11, fontWeight: '800', color: colors.muted },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.paper, borderRadius: 14, padding: 12 },
  pairTag: { fontSize: 10, fontWeight: '900' },
  sum: { flex: 1, backgroundColor: colors.ink, borderRadius: 14, padding: 12, alignItems: 'center' },
  sumLabel: { color: colors.gold, fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  sumValue: { color: colors.white, fontSize: 20, fontWeight: '800' },
});
