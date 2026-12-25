import { SET_PIECE_KINDS, useClubs, useFantasyContentAdmin, usePlayers, usePrizes, useSetPieces } from '@kiwanja/client';
import type { FantasyPrizes, SetPieceTakers } from '@kiwanja/core';
import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorBox, Field, Loading } from '../../components/ui';

type Kind = (typeof SET_PIECE_KINDS)[number]['key'];

/** Penalty, free-kick and corner takers, per club. Up to three each, first choice first. */
export function SetPiecesAdmin() {
  const clubs = useClubs();
  const sp = useSetPieces();
  const [clubId, setClubId] = useState('');
  const squad = usePlayers({ club: clubId || undefined });
  const { saveSetPieces } = useFantasyContentAdmin();
  const [d, setD] = useState<SetPieceTakers>({ penalties: [], freeKicks: [], corners: [], note: '' });
  useEffect(() => {
    if (!clubId && clubs.data?.[0]) setClubId(clubs.data[0].id);
  }, [clubs.data, clubId]);
  useEffect(() => {
    const row = sp.data?.clubs.find((c) => c.club.id === clubId);
    setD({ penalties: row?.penalties.map((p) => p.id) ?? [], freeKicks: row?.freeKicks.map((p) => p.id) ?? [], corners: row?.corners.map((p) => p.id) ?? [], note: row?.provisional ? '' : (row?.note ?? '') });
  }, [sp.data, clubId]);
  if (!clubs.data || !sp.data) return <Loading />;
  const players = (squad.data?.players ?? []).filter((p) => p.clubId === clubId).sort((a, b) => a.lastName.localeCompare(b.lastName));
  const setSlot = (k: Kind, i: number, id: string) => setD((x) => ({ ...x, [k]: [...x[k].slice(0, i), id, ...x[k].slice(i + 1)].filter(Boolean) }));
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
      <div className="card p-4">
        <Field label="Club">
          <select className="input" value={clubId} onChange={(e) => setClubId(e.target.value)}>
            {clubs.data.map((c) => {
              const row = sp.data.clubs.find((r) => r.club.id === c.id);
              const done = row && (row.penalties.length || row.freeKicks.length || row.corners.length);
              return (
                <option key={c.id} value={c.id}>
                  {done ? (row.provisional ? '? ' : '✓ ') : ''}
                  {c.name}
                </option>
              );
            })}
          </select>
        </Field>
        <p className="mt-3 text-sm text-ink/55">Fans see these on the Fantasy tab. Pick up to three players for each, first choice first. Leave blank when you don't know yet.</p>
        {sp.data.clubs.find((c) => c.club.id === clubId)?.provisional && <p className="mt-3 rounded-xl bg-gold/10 p-3 text-sm">These takers are provisional, picked from match reports and season stats. Check them and save to mark them as confirmed.</p>}
      </div>
      <div className="card space-y-4 p-4">
        {SET_PIECE_KINDS.map((k) => (
          <Field key={k.key} label={k.label}>
            <div className="grid gap-2 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <select key={i} className="input" value={d[k.key][i] ?? ''} onChange={(e) => setSlot(k.key, i, e.target.value)} disabled={i > d[k.key].length}>
                  <option value="">{i === 0 ? 'First choice' : i === 1 ? 'Second choice' : 'Third choice'}</option>
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.firstName} {p.lastName} ({p.position})
                    </option>
                  ))}
                </select>
              ))}
            </div>
          </Field>
        ))}
        <Field label="Note (optional)">
          <input className="input" value={d.note ?? ''} maxLength={200} onChange={(e) => setD({ ...d, note: e.target.value })} placeholder="e.g. Shares penalties with the captain" />
        </Field>
        {saveSetPieces.error && <ErrorBox error={saveSetPieces.error} />}
        <button className="btn-primary" disabled={saveSetPieces.isPending} onClick={() => saveSetPieces.mutate({ clubId, ...d, note: d.note || null })}>
          {saveSetPieces.isSuccess && !saveSetPieces.isPending ? 'Saved' : 'Save takers'}
        </button>
      </div>
    </div>
  );
}

/** The prizes list fans see under Fantasy > Prizes. */
export function PrizesAdmin() {
  const { data } = usePrizes();
  const { savePrizes } = useFantasyContentAdmin();
  const [d, setD] = useState<FantasyPrizes | null>(null);
  useEffect(() => {
    if (data) setD({ intro: data.intro ?? '', confirmed: data.confirmed, items: data.items });
  }, [data]);
  if (!d) return <Loading />;
  const setItem = (i: number, patch: Partial<FantasyPrizes['items'][number]>) => setD({ ...d, items: d.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  return (
    <div className="card max-w-3xl space-y-4 p-4">
      <Field label="Introduction">
        <textarea className="input" rows={2} value={d.intro ?? ''} maxLength={400} onChange={(e) => setD({ ...d, intro: e.target.value })} />
      </Field>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={d.confirmed} onChange={(e) => setD({ ...d, confirmed: e.target.checked })} />
        These prizes are confirmed (hides the "being confirmed" line)
      </label>
      {d.items.map((it, i) => (
        <div key={i} className="grid gap-2 rounded-xl bg-ink/[0.03] p-3 sm:grid-cols-[1fr_1.4fr_auto]">
          <input className="input" value={it.title} maxLength={60} placeholder="Title, e.g. Season champion" onChange={(e) => setItem(i, { title: e.target.value })} />
          <input className="input" value={it.prize} maxLength={120} placeholder="Prize" onChange={(e) => setItem(i, { prize: e.target.value })} />
          <button className="btn-ghost" onClick={() => setD({ ...d, items: d.items.filter((_, j) => j !== i) })} aria-label="Remove prize">
            <Trash2 className="h-4 w-4" />
          </button>
          <input className="input sm:col-span-3" value={it.detail ?? ''} maxLength={200} placeholder="How to win it" onChange={(e) => setItem(i, { detail: e.target.value })} />
        </div>
      ))}
      <div className="flex gap-2">
        <button className="btn-ghost" disabled={d.items.length >= 12} onClick={() => setD({ ...d, items: [...d.items, { title: '', prize: '', detail: '' }] })}>
          <Plus className="h-4 w-4" /> Add prize
        </button>
        <button className="btn-primary" disabled={savePrizes.isPending} onClick={() => savePrizes.mutate({ ...d, intro: d.intro || null, items: d.items.map((x) => ({ ...x, detail: x.detail || null })) })}>
          {savePrizes.isSuccess && !savePrizes.isPending ? 'Saved' : 'Save prizes'}
        </button>
      </div>
      {savePrizes.error && <ErrorBox error={savePrizes.error} />}
    </div>
  );
}
