import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { availabilityLevel } from '@kiwanja/core';
import { autoPickPlan, emptyPlan, openSlotCount, openSlots, planAddBlocker, planPairs, planSlots, planSquad, POSITION_LABEL, toggleRemove, addToPlan, usePlayers, type TransferPlan, type TransferPreview as Preview } from '@kiwanja/client';
import clsx from 'clsx';
import { ArrowRight, RotateCcw, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { FixturePills, PlayerCardHeader, SquadList, groupByPosition, type ListRow } from '../../components/myTeam';
import { Pitch, type PitchSlot } from '../../components/Pitch';
import { PlayerMarket } from '../../components/PlayerMarket';
import { Empty, ErrorBox, Loading, Modal } from '../../components/ui';
import { useMeta, type Player } from '../../hooks/data';
import { api } from '../../lib/api';
import { dateTime, price } from '../../lib/format';
import { useMyTeam, ViewToggle } from './MyTeam';

/** Auto-pick favours form, then season points, then price. */
const pickScore = (p: Player) => (p.stats?.form ?? 0) * 3 + (p.stats?.totalPoints ?? 0) + p.price / 100;

export function TransfersPage() {
  const qc = useQueryClient();
  const { data: meta } = useMeta();
  const { data, isLoading } = useMyTeam();
  const pool = usePlayers({});
  const [plan, setPlan] = useState<TransferPlan<Player>>(emptyPlan());
  const [sel, setSel] = useState<Player | null>(null);
  const [marketPos, setMarketPos] = useState<string | null>(null);
  const [mode, setMode] = useState<'pitch' | 'list'>('pitch');
  const [wildcard, setWildcard] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const history = useQuery({ queryKey: ['fantasy', 'transfers'], queryFn: () => api<{ id: string; createdAt: string; cost: number; isWildcard: boolean; isFreeHit: boolean; gameweek: { number: number }; playerIn: Player; playerOut: Player; priceIn: number; priceOut: number }[]>('/fantasy/transfers') });

  const pairs = planPairs(plan);
  const body = useMemo(() => ({ transfers: pairs.map((p) => ({ outId: p.out.id, inId: p.in.id })), useWildcard: wildcard }), [pairs, wildcard]);
  const bodyKey = JSON.stringify(body);
  useEffect(() => {
    if (!body.transfers.length) return setPreview(null);
    let cancelled = false;
    api<Preview>('/fantasy/transfers/preview', { body }).then((p) => !cancelled && setPreview(p)).catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bodyKey]);

  const apply = useMutation({
    mutationFn: () => api('/fantasy/transfers', { body }),
    onSuccess: () => {
      setPlan(emptyPlan());
      setConfirm(false);
      setWildcard(false);
      qc.invalidateQueries({ queryKey: ['fantasy'] });
      qc.invalidateQueries({ queryKey: ['players'] });
    },
  });

  if (isLoading || !meta) return <Loading />;
  if (!data?.team) return <Navigate to="/create-team" replace />;
  if (!data.nextGameweek) return <Empty title="No upcoming gameweek">Transfers open again when the next gameweek is scheduled.</Empty>;

  const rules = meta.rules;
  const squad = data.squad.map((s) => s.player);
  const fixturesOf = (p: Player) => data.upcoming?.[p.clubId] ?? data.squad.find((s) => s.playerId === p.id)?.nextFixtures;
  const after = planSquad(squad, plan, data.team.bank);
  const info = data.transfersInfo;
  const open = openSlots(plan);
  const empties = openSlotCount(plan);
  const wcActive = wildcard || info.wildcardActive;
  const freeLeft = info.unlimited || wcActive || info.freeHitActive ? '∞' : Math.max(0, info.freeTransfers - pairs.length);
  const cost = preview?.cost ?? 0;
  const firstOpen = (['GK', 'DEF', 'MID', 'FWD'] as const).find((p) => open[p] > 0) ?? null;
  const lockedPos = marketPos ?? firstOpen ?? undefined;

  const slots = planSlots(squad, plan);
  const toSlot = (s: (typeof slots)[number]): PitchSlot =>
    s.player
      ? {
          key: s.key,
          position: s.position,
          name: s.player.lastName || s.player.firstName,
          club: s.player.club,
          caption: price(s.player.price),
          isNew: s.isNew,
          alert: availabilityLevel(s.player) === 'none' ? null : (availabilityLevel(s.player) as 'amber' | 'red'),
        }
      : { key: s.key, position: s.position, empty: true, caption: 'Add', highlighted: lockedPos === s.position };
  const onSlot = (key: string) => {
    const s = slots.find((x) => x.key === key)!;
    if (!s.player) {
      setMarketPos(s.position);
      document.getElementById('market')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else setSel(s.player);
  };
  const autoPick = () => setPlan(autoPickPlan(squad, data.team!.bank, plan, pool.data?.players ?? [], rules, pickScore));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-pitch">Transfers</div>
          <h1 className="font-display text-2xl font-bold">{data.nextGameweek.name}</h1>
          <p className="text-sm text-ink/60">Deadline {dateTime(data.nextGameweek.deadlineAt)}</p>
        </div>
        <Link to="/my-team?tab=pick" className="btn-ghost">
          Back to Pick team
        </Link>
      </div>

      {/* The money bar stays on screen while you shop, like the transfer header on FPL. */}
      <div className="sticky top-14 z-20 mb-4 rounded-2xl bg-ink p-3 text-white shadow-card sm:top-16">
        <div className="grid grid-cols-4 gap-2 text-center">
          <BarStat label="Free transfers" value={freeLeft} />
          <BarStat label="Cost" value={cost ? `-${cost} pts` : '0 pts'} tone={cost ? 'bad' : undefined} />
          <BarStat label="Money left" value={price(after.bank)} tone={after.bank < 0 ? 'bad' : undefined} />
          <BarStat label="Players" value={`${rules.squad.size - empties}/${rules.squad.size}`} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {info.freeHitActive ? (
            <span className="flex items-center gap-2 rounded-full bg-gold px-3 py-1.5 text-xs font-bold text-ink">Free Hit active</span>
          ) : (
          <label className={clsx('flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold', wcActive ? 'bg-gold text-ink' : 'bg-white/10')}>
            <input type="checkbox" checked={wcActive} disabled={info.wildcardActive || info.wildcardsLeft <= 0} onChange={(e) => setWildcard(e.target.checked)} className="h-3.5 w-3.5 accent-gold" />
            Wildcard {info.wildcardActive ? 'active' : `(${info.wildcardsLeft} left)`}
          </label>
          )}
          <div className="ml-auto flex gap-2">
            <button className="btn bg-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/20" disabled={!empties || pool.isLoading} onClick={autoPick}>
              <Sparkles className="h-3.5 w-3.5" /> Auto pick
            </button>
            <button className="btn bg-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/20" disabled={!plan.removed.length} onClick={() => setPlan(emptyPlan())}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button className="btn bg-gold px-4 py-1.5 text-xs text-ink hover:bg-gold-600" disabled={!pairs.length || empties > 0 || !!preview?.issues.length} onClick={() => setConfirm(true)}>
              Make transfers{pairs.length ? ` (${pairs.length})` : ''}
            </button>
          </div>
        </div>
        {empties > 0 && <p className="mt-2 text-xs text-white/70">Fill {empties === 1 ? 'the empty place' : `the ${empties} empty places`} to continue. Pick from the player list{firstOpen ? ` (${POSITION_LABEL[firstOpen].toLowerCase()})` : ''}.</p>}
        {preview?.issues.map((i) => (
          <p key={i.message} className="mt-2 rounded-lg bg-clay px-3 py-1.5 text-xs">
            {i.message}
          </p>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-ink/60">Click a player to remove them, then pick a replacement.</p>
            <ViewToggle value={mode} onChange={setMode} />
          </div>
          {mode === 'pitch' ? (
            <Pitch starters={slots.map(toSlot)} onSelect={onSlot} />
          ) : (
            <SquadList
              groups={groupByPosition(
                after.players.map<ListRow>((p) => ({ key: p.id, player: p, fixtures: fixturesOf(p), isNew: plan.added.some((x) => x.id === p.id) })),
              )}
              onSelect={(k) => setSel(after.players.find((p) => p.id === k) ?? null)}
            />
          )}
          {plan.removed.length > 0 && (
            <div className="card p-4">
              <h2 className="mb-2 font-display font-bold">This gameweek's transfers</h2>
              {plan.removed.map((out) => {
                const pair = pairs.find((x) => x.out.id === out.id);
                return (
                  <div key={out.id} className="flex items-center gap-2 border-b border-ink/5 py-2 text-sm">
                    <span className="flex-1 truncate text-clay">
                      {out.firstName} {out.lastName} <span className="text-ink/40">{price(out.price)}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-ink/40" />
                    <span className={clsx('flex-1 truncate text-right font-semibold', pair ? 'text-win-700' : 'text-ink/40')}>{pair ? `${pair.in.firstName} ${pair.in.lastName} ${price(pair.in.price)}` : `Choose a ${out.position}`}</span>
                    <button className="rounded-full p-1 text-ink/50 hover:bg-ink/5" onClick={() => setPlan(toggleRemove(plan, out))} aria-label="Undo">
                      <Undo2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div id="market" className="card h-fit scroll-mt-40 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display font-bold">Player selection</h2>
            {lockedPos && (
              <span className="chip bg-pitch-50 text-pitch-700">
                {POSITION_LABEL[lockedPos as keyof typeof POSITION_LABEL]}
                {marketPos && (
                  <button className="ml-1 font-bold" onClick={() => setMarketPos(null)} aria-label="Show all positions">
                    ×
                  </button>
                )}
              </span>
            )}
          </div>
          {!plan.removed.length && <p className="mb-2 rounded-lg bg-paper px-3 py-2 text-xs text-ink/60">Remove a player first to make room. Then the list shows who fits your budget and the 3-per-club rule.</p>}
          <PlayerMarket
            key={lockedPos ?? 'all'}
            compact
            lockedPosition={lockedPos}
            extra={(p) => (
              <div className="mt-1">
                <FixturePills fixtures={fixturesOf(p)} />
              </div>
            )}
            action={(p) => {
              const r = plan.removed.length ? planAddBlocker(squad, data.team!.bank, plan, p, rules) : 'Remove first';
              return (
                <button
                  className={clsx('w-24 rounded-lg px-2 py-1.5 text-xs font-semibold', r ? 'bg-ink/5 text-ink/40' : 'bg-pitch text-white hover:bg-pitch-600')}
                  disabled={!!r}
                  onClick={() => {
                    setPlan(addToPlan(plan, p));
                    setMarketPos(null);
                  }}
                >
                  {r ?? 'Add'}
                </button>
              );
            }}
          />
        </div>
      </div>

      <div className="card mt-6 p-4">
        <h2 className="mb-2 font-display font-bold">Transfer history</h2>
        {history.data?.length ? (
          <ul className="space-y-1.5 text-sm">
            {history.data.map((h) => (
              <li key={h.id} className="flex items-center gap-2">
                <span className="w-12 text-xs text-ink/50">GW{h.gameweek.number}</span>
                <span className="flex-1 truncate">
                  <span className="text-clay">{h.playerOut.lastName}</span> → <span className="font-semibold">{h.playerIn.lastName}</span>
                </span>
                <span className="text-xs tabular-nums text-ink/50">
                  {price(h.priceOut)} → {price(h.priceIn)}
                </span>
                {h.isFreeHit ? <span className="chip bg-gold-50 text-gold-600">FH</span> : h.isWildcard ? <span className="chip bg-gold-50 text-gold-600">WC</span> : h.cost ? <span className="chip bg-clay-50 text-clay-600">-{h.cost}</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink/50">No transfers yet.</p>
        )}
      </div>

      <Modal open={!!sel} onClose={() => setSel(null)} title={sel ? `${sel.firstName} ${sel.lastName}` : ''}>
        {sel && (
          <div className="space-y-4">
            <PlayerCardHeader player={sel} fixtures={fixturesOf(sel)} />
            <button
              className="btn w-full bg-clay text-white hover:bg-clay-600"
              onClick={() => {
                setPlan(toggleRemove(plan, sel));
                setMarketPos(sel.position);
                setSel(null);
              }}
            >
              {plan.added.some((x) => x.id === sel.id) ? (
                <>
                  <Undo2 className="h-4 w-4" /> Undo this signing
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" /> Remove (sells for {price(sel.price)})
                </>
              )}
            </button>
            <Link to={`/players/${sel.id}`} className="btn-ghost w-full">
              View full profile
            </Link>
          </div>
        )}
      </Modal>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirm transfers">
        <div className="space-y-3 text-sm">
          {pairs.map((t) => (
            <div key={t.out.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl bg-paper p-3">
              <div>
                <div className="text-[10px] font-bold uppercase text-clay">Out</div>
                <div className="font-semibold">{t.out.lastName || t.out.firstName}</div>
                <div className="text-xs text-ink/50">{price(t.out.price)}</div>
              </div>
              <ArrowRight className="h-4 w-4 text-ink/40" />
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase text-win-700">In</div>
                <div className="font-semibold">{t.in.lastName || t.in.firstName}</div>
                <div className="text-xs text-ink/50">{price(t.in.price)}</div>
              </div>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-ink p-3 text-white">
              <div className="text-[10px] font-bold uppercase text-gold">Points cost</div>
              <div className="font-display text-xl font-bold">{preview?.cost ? `-${preview.cost}` : '0'}</div>
            </div>
            <div className="rounded-xl bg-ink p-3 text-white">
              <div className="text-[10px] font-bold uppercase text-gold">Money left</div>
              <div className="font-display text-xl font-bold">{price(preview?.bankAfter ?? after.bank)}</div>
            </div>
          </div>
          {preview?.wildcard && !info.wildcardActive && <div className="rounded-lg bg-gold-50 px-3 py-2 text-gold-600">Your Wildcard will be played: all transfers this gameweek are free.</div>}
          {preview?.freeHit && <div className="rounded-lg bg-gold-50 px-3 py-2 text-gold-600">Free Hit: these signings play {data.nextGameweek.name} only. After the deadline your saved squad comes back.</div>}
          {!!preview?.cost && <div className="rounded-lg bg-clay-50 px-3 py-2 text-clay-600">You have {info.freeTransfers} free transfer(s). Each extra one costs {info.hitCost} points from next gameweek's score.</div>}
          <ErrorBox error={apply.error} />
          <button className="btn-primary w-full" disabled={apply.isPending} onClick={() => apply.mutate()}>
            {apply.isPending ? 'Confirming…' : 'Confirm transfers'}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function BarStat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'bad' }) {
  return (
    <div>
      <div className="text-[10px] font-bold uppercase tracking-wider text-gold">{label}</div>
      <div className={clsx('font-display text-base font-bold tabular-nums sm:text-lg', tone === 'bad' && 'text-red-300')}>{value}</div>
    </div>
  );
}
