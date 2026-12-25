import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { availabilityLevel, CHIP_INFO } from '@kiwanja/core';
import { activeChip, applyFormation, canSwap as canSwapIn, comparePath, currentFormation, DIFFICULTY_COLORS, draftFromSquad, fixtureLabel, lineupChanged, lineupIssues, lineupPayload, makeCaptain, makeViceCaptain, swap as swapIn, useTeamView, type ChipState, type LineupDraft, type MyTeamResponse, type LivePick, type TeamGameweekView } from '@kiwanja/client';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, GitCompareArrows, Info, LayoutGrid, List, Repeat, Shirt } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActiveChipBanner, ChipsBar, difficultyStyle, FixturePills, groupByPosition, icons, PlayerCardHeader, SheetAction, SquadList, type ListRow } from '../../components/myTeam';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { Avatar } from '../../components/brand';
import { Pitch, type PitchSlot } from '../../components/Pitch';
import { Countdown, Empty, ErrorBox, Loading, Modal, Stat, Tabs } from '../../components/ui';
import { useMeta, useGameweeks } from '../../hooks/data';
import { api } from '../../lib/api';
import { dateTime, price, shortName } from '../../lib/format';

export type { TeamGameweekView };

export const useMyTeam = () => useQuery({ queryKey: ['fantasy', 'me'], queryFn: () => api<MyTeamResponse>('/fantasy/me') });

export function MyTeamPage() {
  const { data, isLoading, error } = useMyTeam();
  const [params, setParams] = useSearchParams();
  const hasLive = !!data?.live;
  const tab: 'points' | 'pick' = params.get('tab') === 'pick' || (data && !data.live) ? 'pick' : 'points';
  const setTab = (t: 'points' | 'pick') => setParams(t === 'pick' ? { tab: 'pick' } : {}, { replace: true });
  if (isLoading) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  if (!data?.team) return <Navigate to="/create-team" replace />;
  const t = data.team;
  const gwName = (data.live ? data.currentGameweek?.name : data.nextGameweek?.name) ?? 'Gameweek';
  return (
    <div>
      <section className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-pitch-700 via-pitch to-pitch-600 p-5 text-white shadow-card sm:p-6">
        <div className="pointer-events-none absolute -top-10 right-24 h-32 w-4 rotate-[28deg] rounded bg-gold" aria-hidden />
        <div className="pointer-events-none absolute -top-10 right-12 h-32 w-4 rotate-[28deg] rounded bg-gold/50" aria-hidden />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-gold">My team</div>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">{t.name}</h1>
            <p className="text-sm text-white/70">
              Overall rank #{data.rank} · {t.totalPoints} pts
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setTab('pick')} className={clsx('btn', tab === 'pick' ? 'bg-gold text-ink' : 'bg-white/15 text-white hover:bg-white/25')}>
              <Shirt className="h-4 w-4" /> Pick team
            </button>
            <Link to="/transfers" className="btn bg-white/15 text-white hover:bg-white/25">
              <Repeat className="h-4 w-4" /> Transfers
            </Link>
          </div>
        </div>
        <div className="relative mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <HeroStat label={gwName} value={data.live?.score?.net ?? '-'} hint={data.live ? 'Live points' : 'Starts at the deadline'} />
          <HeroStat label="Squad value" value={price(data.squadValue)} hint={`Bank ${price(t.bank)}`} />
          <HeroStat label="Free transfers" value={data.transfersInfo.unlimited || data.transfersInfo.freeHitActive ? '∞' : t.freeTransfers} hint={data.transfersInfo.freeHitActive ? 'Free Hit active' : data.transfersInfo.unlimited ? 'Unlimited until your first deadline' : `then -${data.transfersInfo.hitCost} pts each`} />
          <HeroStat label={data.nextGameweek ? `${data.nextGameweek.name} deadline` : 'Deadline'} value={data.nextGameweek ? <Countdown to={data.nextGameweek.deadlineAt} /> : '-'} hint={data.nextGameweek ? dateTime(data.nextGameweek.deadlineAt) : 'Season complete'} />
        </div>
      </section>
      {hasLive && (
        <div className="mb-4 max-w-md">
          <Tabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'points' as const, label: 'Points' },
              { value: 'pick' as const, label: data.nextGameweek ? `Pick team · ${data.nextGameweek.name}` : 'Pick team' },
            ]}
          />
        </div>
      )}
      {tab === 'points' && data.live ? <MyPoints data={data} /> : <PickTeam data={data} />}
    </div>
  );
}

function HeroStat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3 py-2.5 backdrop-blur-sm">
      <div className="truncate text-[11px] font-bold uppercase tracking-wider text-gold">{label}</div>
      <div className="font-display text-xl font-bold tabular-nums">{value}</div>
      {hint && <div className="truncate text-[11px] text-white/60">{hint}</div>}
    </div>
  );
}

/** Points with gameweek arrows: the current gameweek comes from /me, older ones from the team view. */
function MyPoints({ data }: { data: MyTeamResponse }) {
  const gws = useGameweeks();
  const current = data.currentGameweek!.number;
  const [gw, setGw] = useState(current);
  const start = (data.team as { startGameweek?: number }).startGameweek ?? 1;
  const played = (gws.data ?? []).filter((g) => g.status !== 'UPCOMING' && g.number >= start).map((g) => g.number);
  const older = useTeamView(gw !== current ? data.team!.id : undefined, gw);
  const view = gw === current ? data.live : older.data?.view ?? null;
  const prev = played.filter((n) => n < gw).pop();
  const next = played.find((n) => n > gw);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between rounded-2xl bg-ink px-2 py-2 text-white">
        <button className="rounded-full p-2 hover:bg-white/10 disabled:opacity-30" disabled={prev == null} onClick={() => prev != null && setGw(prev)} aria-label="Previous gameweek">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <div className="font-display text-lg font-bold">Gameweek {gw}</div>
          {gw === current && <div className="text-[11px] font-semibold uppercase tracking-wider text-gold">{data.currentGameweek?.status === 'FINISHED' ? 'Final' : 'Live'}</div>}
        </div>
        <button className="rounded-full p-2 hover:bg-white/10 disabled:opacity-30" disabled={next == null} onClick={() => next != null && setGw(next)} aria-label="Next gameweek">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      {gw !== current && older.isLoading ? <Loading /> : view && view.picks.length ? <PointsView view={view} /> : <Empty title="No line-up for this gameweek" />}
    </div>
  );
}

/** Gameweek points on the pitch, with the score panel and per-player explanations. */
export function PointsView({ view }: { view: TeamGameweekView }) {
  const [sel, setSel] = useState<LivePick | null>(null);
  const [mode, setMode] = useState<'pitch' | 'list'>('pitch');
  const toSlot = (p: LivePick): PitchSlot => ({
    key: p.playerId,
    position: p.position,
    name: p.player.lastName,
    club: p.player.club,
    caption: (
      <span className="tabular-nums">
        {p.counted ? p.teamPoints : p.provisionalPoints}
        {p.confirmedPoints !== p.provisionalPoints && <span className="ml-1 text-gold">({p.confirmedPoints * (p.multiplier || 1)}✓)</span>}
      </span>
    ),
    badge: p.isCaptain ? 'C' : p.isViceCaptain ? 'V' : null,
    muted: !p.counted,
    tag: p.subbedIn ? <span className="chip bg-win text-white">IN</span> : p.subbedOut ? <span className="chip bg-clay text-white">OUT</span> : undefined,
  });
  const starters = view.picks.filter((p) => p.counted || (p.slot <= 11 && !p.subbedOut)).sort((a, b) => a.slot - b.slot);
  const bench = view.picks.filter((p) => !starters.includes(p)).sort((a, b) => a.slot - b.slot);
  const chip = view.chip ? CHIP_INFO[view.chip] : null;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          <div className="col-span-3 flex items-center justify-between rounded-2xl bg-gradient-to-r from-pitch to-pitch-600 p-4 text-white sm:col-span-2 sm:block">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gold">Points</div>
            <div className="font-display text-4xl font-bold tabular-nums">{view.score?.net ?? 0}</div>
            {!!view.score?.transferCost && <div className="text-xs text-white/70">after -{view.score.transferCost} hit</div>}
          </div>
          <MiniStat label="Average" value={view.average ?? '-'} />
          <MiniStat label="Highest" value={view.highest ?? '-'} />
          <MiniStat label="GW rank" value={view.gameweekRank ? `#${view.gameweekRank}` : '-'} />
        </div>
        {chip && (
          <div className="flex items-center gap-2 rounded-xl bg-gold-50 px-3 py-2 text-sm">
            <span className="chip bg-gold text-ink">{chip.short}</span> {chip.label} played this gameweek.
          </div>
        )}
        <div className="flex justify-end">
          <ViewToggle value={mode} onChange={setMode} />
        </div>
        {mode === 'pitch' ? (
          <Pitch starters={starters.map(toSlot)} bench={bench.map(toSlot)} onSelect={(k) => setSel(view.picks.find((p) => p.playerId === k) ?? null)} />
        ) : (
          <SquadList
            groups={[
              { title: 'Starters', rows: starters.map((p) => ({ key: p.playerId, player: p.player, badge: p.isCaptain ? 'C' : p.isViceCaptain ? 'V' : null, right: p.teamPoints })) },
              { title: 'Substitutes', rows: bench.map((p) => ({ key: p.playerId, player: p.player, right: p.provisionalPoints, muted: true })) },
            ]}
            onSelect={(k) => setSel(view.picks.find((p) => p.playerId === k) ?? null)}
          />
        )}
      </div>
      <div className="card h-fit p-4">
        <h3 className="font-display font-bold">How the points add up</h3>
        <p className="mt-1 flex items-start gap-1.5 text-xs text-ink/60">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Provisional points appear as soon as our analyst logs an event. Numbers marked ✓ are confirmed by a second analyst.
        </p>
        {view.autoSubs.length > 0 && <div className="mt-3 rounded-lg bg-pitch-50 p-2 text-xs text-pitch-700">{view.autoSubs.length} automatic substitution(s) applied.</div>}
        {view.multiplierTo && view.picks.find((p) => p.isCaptain)?.playerId !== view.multiplierTo && <div className="mt-2 rounded-lg bg-gold-50 p-2 text-xs text-gold-600">Your captain did not play: the vice-captain gets the armband.</div>}
        <table className="table mt-3">
          <tbody>
            {view.picks
              .filter((p) => p.counted)
              .sort((a, b) => b.teamPoints - a.teamPoints)
              .map((p) => (
                <tr key={p.playerId} className="cursor-pointer hover:bg-ink/5" onClick={() => setSel(p)}>
                  <td className="px-1">
                    {shortName(p.player)} {p.multiplier > 1 && <span className="chip bg-gold text-ink">x{p.multiplier}</span>}
                  </td>
                  <td className="px-1 text-right font-bold tabular-nums">{p.teamPoints}</td>
                </tr>
              ))}
          </tbody>
        </table>
        {!!view.score?.transferCost && <div className="mt-2 flex justify-between border-t border-ink/10 pt-2 text-sm text-clay"><span>Transfer hits</span><span>-{view.score.transferCost}</span></div>}
      </div>
      <Modal open={!!sel} onClose={() => setSel(null)} title={sel ? `${sel.player.firstName} ${sel.player.lastName}` : ''}>
        {sel && <PointsBreakdown pick={sel} />}
      </Modal>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white p-3 text-center shadow-card ring-1 ring-ink/5">
      <div className="font-display text-2xl font-bold tabular-nums">{value}</div>
      <div className="text-[10px] font-bold uppercase tracking-wider text-ink/50">{label}</div>
    </div>
  );
}

export function ViewToggle({ value, onChange }: { value: 'pitch' | 'list'; onChange: (v: 'pitch' | 'list') => void }) {
  return (
    <div className="inline-flex rounded-full bg-ink/5 p-1 text-xs font-bold">
      {(['pitch', 'list'] as const).map((v) => (
        <button key={v} onClick={() => onChange(v)} className={clsx('flex items-center gap-1 rounded-full px-3 py-1.5', value === v ? 'bg-white text-ink shadow' : 'text-ink/60')}>
          {v === 'pitch' ? <LayoutGrid className="h-3.5 w-3.5" /> : <List className="h-3.5 w-3.5" />}
          {v === 'pitch' ? 'Pitch view' : 'List view'}
        </button>
      ))}
    </div>
  );
}

function PointsBreakdown({ pick }: { pick: LivePick }) {
  return (
    <div className="space-y-4">
      {pick.breakdown.length === 0 && <Empty title="No match yet">Points appear when this player's match kicks off.</Empty>}
      {pick.breakdown.map((b) => (
        <div key={b.fixtureId} className="rounded-xl bg-paper p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-ink/60">
            <span>Match status: {b.fixtureStatus.replace('_', ' ').toLowerCase()}</span>
            <Link to={`/match/${b.fixtureId}`} className="text-pitch">
              Match centre
            </Link>
          </div>
          <table className="table">
            <thead>
              <tr>
                <th className="px-1">Rule</th>
                <th className="px-1 text-right">Stat</th>
                <th className="px-1 text-right">Provisional</th>
                <th className="px-1 text-right">Confirmed</th>
              </tr>
            </thead>
            <tbody>
              {[...new Set([...b.provisional, ...b.confirmed].map((l) => l.code))].map((code) => {
                const p = b.provisional.find((l) => l.code === code);
                const c = b.confirmed.find((l) => l.code === code);
                return (
                  <tr key={code}>
                    <td className="px-1">{(p ?? c)!.label}</td>
                    <td className="px-1 text-right tabular-nums">{(p ?? c)!.value}</td>
                    <td className="px-1 text-right font-semibold tabular-nums">{p?.points ?? 0}</td>
                    <td className="px-1 text-right tabular-nums text-pitch">{c?.points ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
      <div className="flex justify-between rounded-xl bg-ink p-3 text-white">
        <span>
          Total {pick.multiplier > 1 ? `(captain x${pick.multiplier})` : ''}
          {!pick.counted && ' · on the bench'}
        </span>
        <span className="font-display font-bold">{pick.counted ? pick.teamPoints : pick.provisionalPoints}</span>
      </div>
      <Link to={`/players/${pick.playerId}`} className="btn-ghost w-full">
        Player profile
      </Link>
    </div>
  );
}

type Draft = LineupDraft;

function PickTeam({ data }: { data: MyTeamResponse }) {
  const qc = useQueryClient();
  const { data: meta } = useMeta();
  const rules = meta!.rules;
  const initial = useMemo<Draft[]>(() => draftFromSquad(data.squad), [data.squad]);
  const [draft, setDraft] = useState<Draft[]>(initial);
  const [sel, setSel] = useState<string | null>(null);
  const [swapFrom, setSwapFrom] = useState<string | null>(null);
  const [mode, setMode] = useState<'pitch' | 'list'>('pitch');
  const [chipAsk, setChipAsk] = useState<ChipState | null>(null);
  useEffect(() => setDraft(initial), [initial]);
  const n = rules.squad.startersCount;
  const issues = lineupIssues(draft, rules);
  const dirty = lineupChanged(draft, initial);
  const save = useMutation({
    mutationFn: () => api('/fantasy/lineup', { method: 'PUT', body: { picks: lineupPayload(draft) } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['fantasy'] }),
  });
  const chip = useMutation({
    mutationFn: (c: ChipState) => api('/fantasy/chips', { body: { chip: c.chip, active: c.status !== 'ACTIVE' } }),
    onSuccess: () => {
      setChipAsk(null);
      qc.invalidateQueries({ queryKey: ['fantasy'] });
    },
  });
  const swap = (a: string, b: string) => setDraft(swapIn(draft, a, b, rules));
  const canSwap = (a: string, b: string) => canSwapIn(draft, a, b, rules);
  const setFormation = (f: string) => setDraft(applyFormation(draft, f, rules));
  const active = activeChip(data.chips);

  const onSelect = (id: string) => {
    if (swapFrom) {
      if (id !== swapFrom && canSwap(swapFrom, id)) swap(swapFrom, id);
      setSwapFrom(null);
      return;
    }
    setSel(id);
  };

  const nextFx = (d: Draft) => d.nextFixtures?.[0];
  const toSlot = (d: Draft): PitchSlot => ({
    key: d.playerId,
    position: d.position,
    name: d.player.lastName || d.player.firstName,
    club: d.player.club,
    caption: nextFx(d) ? fixtureLabel(nextFx(d)!) : d.nextOpponent ?? price(d.player.price),
    captionColor: difficultyStyle(nextFx(d)?.difficulty),
    badge: d.isCaptain ? 'C' : d.isViceCaptain ? 'V' : null,
    highlighted: swapFrom === d.playerId || (!!swapFrom && swapFrom !== d.playerId && canSwap(swapFrom, d.playerId)),
    muted: !!swapFrom && swapFrom !== d.playerId && !canSwap(swapFrom, d.playerId),
    alert: availabilityLevel(d.player) === 'none' ? null : (availabilityLevel(d.player) as 'amber' | 'red'),
  });
  const sorted = [...draft].sort((a, b) => a.slot - b.slot);
  const selected = draft.find((d) => d.playerId === sel);
  const formation = currentFormation(draft, rules);
  const toRow = (d: Draft): ListRow => ({
    key: d.playerId,
    player: d.player,
    badge: d.isCaptain ? 'C' : d.isViceCaptain ? 'V' : null,
    fixtures: d.nextFixtures,
    highlighted: swapFrom === d.playerId || (!!swapFrom && swapFrom !== d.playerId && canSwap(swapFrom, d.playerId)),
    muted: !!swapFrom && swapFrom !== d.playerId && !canSwap(swapFrom, d.playerId),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <ChipsBar chips={data.chips} busy={chip.isPending ? chip.variables?.chip : null} onToggle={(c) => (c.status === 'ACTIVE' ? chip.mutate(c) : setChipAsk(c))} />
        <ActiveChipBanner chip={active} />
        {active?.chip === 'FREE_HIT' && (
          <Link to="/transfers" className="btn-dark w-full">
            <Repeat className="h-4 w-4" /> Make your Free Hit transfers
          </Link>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink/60">{swapFrom ? '' : 'Click a player to pick your captain or make a substitution.'}</p>
          <ViewToggle value={mode} onChange={setMode} />
        </div>
        {swapFrom && (
          <div className="flex items-center justify-between rounded-xl bg-gold-50 px-3 py-2 text-sm">
            <span>Click a highlighted player to swap.</span>
            <button className="font-semibold" onClick={() => setSwapFrom(null)}>
              Cancel
            </button>
          </div>
        )}
        {mode === 'pitch' ? (
          <Pitch starters={sorted.filter((d) => d.slot <= n).map(toSlot)} bench={sorted.filter((d) => d.slot > n).map(toSlot)} onSelect={onSelect} benchLabel={active?.chip === 'BENCH_BOOST' ? 'Substitutes · Bench Boost: all count' : 'Substitutes (in order)'} />
        ) : (
          <SquadList
            groups={[
              ...groupByPosition(sorted.filter((d) => d.slot <= n).map(toRow)).map((g) => ({ ...g, title: `Starting ${g.title.toLowerCase()}` })),
              { title: 'Substitutes', rows: sorted.filter((d) => d.slot > n).map(toRow) },
            ]}
            onSelect={onSelect}
          />
        )}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink/50">
          <span className="font-semibold">Fixture difficulty:</span>
          {[1, 2, 3, 4, 5].map((d) => (
            <span key={d} className="flex items-center gap-1">
              <span className="h-3 w-3 rounded" style={{ background: DIFFICULTY_COLORS[d].bg }} /> {DIFFICULTY_COLORS[d].label}
            </span>
          ))}
        </div>
      </div>
      <div className="h-fit space-y-4 lg:sticky lg:top-20">
        <div className="card space-y-4 p-4">
          <div>
            <label className="label">Formation · {formation}</label>
            <div className="flex flex-wrap gap-1.5">
              {rules.formations.map((f) => (
                <button key={f} onClick={() => setFormation(f)} className={clsx('rounded-lg px-2.5 py-1 text-sm font-semibold', f === formation ? 'bg-pitch text-white' : 'bg-ink/5 hover:bg-ink/10')}>
                  {f}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-ink/60">Bench order decides automatic substitutions: if a starter doesn't play, the first substitute who did comes on.</p>
          {issues.map((i) => (
            <div key={i.message} className="rounded-lg bg-clay-50 px-3 py-2 text-xs text-clay-600">
              {i.message}
            </div>
          ))}
          <ErrorBox error={save.error} />
          {save.isSuccess && !dirty && <div className="rounded-lg bg-win-50 px-3 py-2 text-xs text-win-700">Team saved for {data.nextGameweek?.name}.</div>}
          <button className="btn-primary w-full" disabled={!dirty || issues.length > 0 || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? 'Saving…' : 'Save your team'}
          </button>
          {dirty && (
            <button className="btn-ghost w-full" onClick={() => setDraft(initial)}>
              Discard changes
            </button>
          )}
        </div>
        <UpcomingCard draft={sorted.filter((d) => d.slot <= n)} />
      </div>
      <Modal open={!!selected} onClose={() => setSel(null)} title={selected ? `${selected.player.firstName} ${selected.player.lastName}` : ''}>
        {selected && (
          <div className="space-y-4">
            <PlayerCardHeader player={selected.player} fixtures={selected.nextFixtures} />
            <div className="grid gap-2">
              <SheetAction
                tone="dark"
                icon={icons.swap}
                onClick={() => {
                  setSwapFrom(selected.playerId);
                  setSel(null);
                }}
              >
                {selected.slot > n ? 'Substitute (bring on or reorder)' : 'Substitute'}
              </SheetAction>
              <div className="grid grid-cols-2 gap-2">
                <SheetAction
                  disabled={selected.slot > n || selected.isCaptain}
                  onClick={() => {
                    setDraft(makeCaptain(draft, selected.playerId));
                    setSel(null);
                  }}
                >
                  <span className="chip bg-gold text-ink">C</span> {selected.isCaptain ? 'Captain' : 'Make captain'}
                </SheetAction>
                <SheetAction
                  disabled={selected.slot > n || selected.isViceCaptain}
                  onClick={() => {
                    setDraft(makeViceCaptain(draft, selected.playerId));
                    setSel(null);
                  }}
                >
                  <span className="chip bg-ink text-white">V</span> {selected.isViceCaptain ? 'Vice-captain' : 'Make vice'}
                </SheetAction>
              </div>
              <Link to={`/players/${selected.playerId}`} className="btn-ghost justify-start">
                {icons.info} View full profile
              </Link>
              <Link to={comparePath(selected.playerId)} className="btn-ghost justify-start">
                <GitCompareArrows className="h-4 w-4" /> Compare with another player
              </Link>
            </div>
          </div>
        )}
      </Modal>
      <Modal open={!!chipAsk} onClose={() => setChipAsk(null)} title={chipAsk ? `Play ${chipAsk.label}?` : ''}>
        {chipAsk && (
          <div className="space-y-3 text-sm">
            <p>{chipAsk.help}</p>
            <p className="text-ink/60">It will be used in {data.nextGameweek?.name}. You can cancel it any time before the deadline. Each chip can be played once a season, and only one chip per gameweek.</p>
            <ErrorBox error={chip.error} />
            <button className="btn-primary w-full" disabled={chip.isPending} onClick={() => chip.mutate(chipAsk)}>
              {chip.isPending ? 'Playing…' : `Play ${chipAsk.label}`}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

/** Your starters' next three fixtures, hardest run last: a quick way to spot who to bench or sell. */
function UpcomingCard({ draft }: { draft: Draft[] }) {
  const rows = [...draft].filter((d) => d.nextFixtures?.length).sort((a, b) => avg(b) - avg(a));
  if (!rows.length) return null;
  return (
    <div className="card p-4">
      <h3 className="font-display font-bold">Your next fixtures</h3>
      <p className="mb-2 text-xs text-ink/50">Starters, easiest run first.</p>
      <div className="space-y-1.5">
        {rows.reverse().map((d) => (
          <div key={d.playerId} className="flex items-center justify-between gap-2 text-sm">
            <span className="truncate font-medium">{d.player.lastName || d.player.firstName}</span>
            <FixturePills fixtures={d.nextFixtures} />
          </div>
        ))}
      </div>
    </div>
  );
}
const avg = (d: Draft) => (d.nextFixtures?.length ? d.nextFixtures.reduce((s, f) => s + f.difficulty, 0) / d.nextFixtures.length : 9);

export function TeamViewPage() {
  const { id } = useParams();
  const gws = useGameweeks();
  const [gw, setGw] = useState<number | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ['fantasy', 'team', id, gw],
    queryFn: () => api<{ team: { name: string; totalPoints: number; user: { displayName: string; avatarColor: string; avatarUrl: string | null } }; rank: number; gameweek: { number: number; name: string } | null; view: TeamGameweekView | null }>(`/fantasy/teams/${id}${gw ? `?gameweek=${gw}` : ''}`),
  });
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  const played = gws.data?.filter((g) => g.status !== 'UPCOMING') ?? [];
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Avatar name={data.team.user.displayName} color={data.team.user.avatarColor} url={data.team.user.avatarUrl} size={48} />
        <div className="flex-1">
          <h1 className="font-display text-2xl font-bold">{data.team.name}</h1>
          <p className="text-sm text-ink/60">
            {data.team.user.displayName} · {data.team.totalPoints} pts · rank #{data.rank}
          </p>
        </div>
        <select className="input w-auto" value={gw ?? data.gameweek?.number ?? ''} onChange={(e) => setGw(Number(e.target.value))} aria-label="Gameweek">
          {played.map((g) => (
            <option key={g.id} value={g.number}>
              {g.name}
            </option>
          ))}
        </select>
      </div>
      {data.view && data.view.picks.length ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:max-w-md">
            <Stat accent label={`${data.gameweek?.name} points`} value={data.view.score?.net ?? 0} />
            <Stat label="Confirmed" value={(data.view.score?.confirmed ?? 0) - (data.view.score?.transferCost ?? 0)} />
          </div>
          <PointsView view={data.view} />
        </>
      ) : (
        <Empty title="No line-up for this gameweek" />
      )}
    </div>
  );
}
