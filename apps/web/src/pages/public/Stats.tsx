import { useSeasonStats, type SeasonStatsRow } from '@kiwanja/client';
import { POSITION_LABELS, POSITIONS, type Position } from '@kiwanja/core';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClubCrest } from '../../components/brand';
import { Loading, PageHeader, Tabs } from '../../components/ui';
import type { Player } from '../../hooks/data';
import { api } from '../../lib/api';
import { price, shortName } from '../../lib/format';

type Row = Player & { stats: NonNullable<Player['stats']> };
const BOARDS: { key: string; title: string; value: (r: Row) => string | number }[] = [
  { key: 'points', title: 'Fantasy points', value: (r) => r.stats.totalPoints },
  { key: 'goals', title: 'Goals', value: (r) => r.stats.goals },
  { key: 'assists', title: 'Assists', value: (r) => r.stats.assists },
  { key: 'cleanSheets', title: 'Clean sheets', value: (r) => r.stats.cleanSheets },
  { key: 'saves', title: 'Saves', value: (r) => r.stats.saves },
  { key: 'form', title: 'In form', value: (r) => r.stats.form },
  { key: 'selected', title: 'Most selected', value: (r) => `${r.stats.selectedByPct}%` },
  { key: 'cards', title: 'Discipline', value: (r) => `${r.stats.yellowCards}🟨 ${r.stats.redCards}🟥` },
];

type SortKey = 'goals' | 'assists' | 'yellowCards' | 'redCards' | 'appearances' | 'winPct' | 'ownGoals';
const COLS: { key: SortKey; label: string; short: string }[] = [
  { key: 'goals', label: 'Goals', short: 'G' },
  { key: 'assists', label: 'Assists', short: 'A' },
  { key: 'yellowCards', label: 'Yellow cards', short: 'YC' },
  { key: 'redCards', label: 'Red cards', short: 'RC' },
  { key: 'appearances', label: 'Appearances', short: 'Apps' },
  { key: 'winPct', label: 'Win %', short: 'Win%' },
  { key: 'ownGoals', label: 'Own goals', short: 'OG' },
];
const PAGE = 20;

/** Every player's official season totals, by position, sortable, 20 a page (like the UPL site). */
function SeasonStats() {
  const { data, isLoading } = useSeasonStats();
  const [pos, setPos] = useState<Position>('FWD');
  const [sort, setSort] = useState<SortKey>('goals');
  const [page, setPage] = useState(0);
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data ?? [])
      .filter((r) => r.position === pos && (!needle || `${r.firstName} ${r.lastName} ${r.club.name}`.toLowerCase().includes(needle)))
      .sort((a, b) => (b.seasonStats[sort] ?? 0) - (a.seasonStats[sort] ?? 0) || b.seasonStats.appearances - a.seasonStats.appearances);
  }, [data, pos, sort, q]);
  if (isLoading) return <Loading />;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);
  const value = (r: SeasonStatsRow, k: SortKey) => (k === 'winPct' ? `${Math.round(r.seasonStats.winPct ?? 0)}` : (r.seasonStats[k] ?? 0));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={pos} onChange={(v) => { setPos(v); setPage(0); }} options={POSITIONS.map((p) => ({ value: p, label: `${POSITION_LABELS[p]}s` }))} />
        <input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Search player or club" className="input max-w-xs flex-1" />
      </div>
      <section className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[11px] uppercase tracking-wide text-ink/50">
              <th className="py-2 pl-3 text-left">#</th>
              <th className="py-2 text-left">Player</th>
              {COLS.map((c) => (
                <th key={c.key} className="px-1 text-center">
                  <button title={`Sort by ${c.label.toLowerCase()}`} onClick={() => { setSort(c.key); setPage(0); }} className={clsx('rounded px-1.5 py-0.5', sort === c.key ? 'bg-pitch text-white' : 'hover:bg-ink/5')}>
                    {c.short}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={r.id} className="border-t border-ink/5">
                <td className="py-2 pl-3 text-xs text-ink/40">{page * PAGE + i + 1}</td>
                <td className="py-1.5">
                  <Link to={`/players/${r.id}`} className="flex items-center gap-2 hover:text-pitch">
                    <ClubCrest club={r.club} size={22} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.firstName} {r.lastName}</span>
                      <span className="block text-[11px] text-ink/40">{r.club.name}</span>
                    </span>
                  </Link>
                </td>
                {COLS.map((c) => (
                  <td key={c.key} className={clsx('text-center tabular-nums', sort === c.key && 'font-bold')}>{value(r, c.key)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="p-4 text-sm text-ink/40">No players found.</p>}
      </section>
      <div className="flex items-center justify-between text-sm">
        <span className="text-ink/50">{rows.length} players · page {page + 1} of {pages}</span>
        <div className="flex gap-2">
          <button className="btn-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <button className="btn-ghost" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>
      <p className="text-xs text-ink/40">Official 2026/27 season totals from the UPL player list, including matches played before our analysts started tracking.</p>
    </div>
  );
}

export function StatsPage() {
  const [tab, setTab] = useState<'season' | 'fantasy'>('season');
  return (
    <div>
      <PageHeader title="Statistics" subtitle="Official season stats for every UPL player, and fantasy leaders from our own match data." />
      <div className="mb-4">
        <Tabs value={tab} onChange={setTab} options={[{ value: 'season', label: 'Season stats' }, { value: 'fantasy', label: 'Fantasy leaders' }]} />
      </div>
      {tab === 'season' ? <SeasonStats /> : <FantasyLeaders />}
    </div>
  );
}

function FantasyLeaders() {
  const { data, isLoading } = useQuery({ queryKey: ['stats', 'leaders'], queryFn: () => api<Record<string, Row[]>>('/stats/leaders') });
  if (isLoading || !data) return <Loading />;
  return (
    <div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {BOARDS.map((b) => (
          <section key={b.key} className="card p-4">
            <h2 className="mb-2 font-display font-bold">{b.title}</h2>
            <ol className="space-y-1">
              {(data[b.key] ?? []).map((r, i) => (
                <li key={r.id}>
                  <Link to={`/players/${r.id}`} className="flex items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-ink/5">
                    <span className="w-4 text-xs text-ink/40">{i + 1}</span>
                    <ClubCrest club={r.club} size={20} />
                    <span className="min-w-0 flex-1 truncate">
                      {shortName(r)} <span className="text-xs text-ink/40">{price(r.price)}</span>
                    </span>
                    <b className="tabular-nums">{b.value(r)}</b>
                  </Link>
                </li>
              ))}
            </ol>
            {!(data[b.key] ?? []).length && <p className="text-sm text-ink/40">No data yet.</p>}
          </section>
        ))}
      </div>
    </div>
  );
}
