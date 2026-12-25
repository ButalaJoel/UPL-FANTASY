import { candidateCaption, candidateName, errorMessage, pollBasisNote, shareTeamVote, useAuth, useTeamVote, type TeamSlot } from '@kiwanja/client';
import { POSITION_LABELS, POSITIONS, type Position } from '@kiwanja/core';
import clsx from 'clsx';
import { Check, Plus, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClubCrest } from '../../components/brand';
import { Pitch, type PitchSlot } from '../../components/Pitch';
import { ShareButton } from '../../components/ShareButton';
import { Empty, ErrorBox, Loading, PageHeader, Tabs } from '../../components/ui';

const toPitch = (slots: TeamSlot[], votes: boolean): PitchSlot[] =>
  slots.map((s) => ({ key: s.key, position: s.position, empty: !s.candidate, name: s.candidate ? candidateName(s.candidate) : undefined, club: s.candidate?.player.club, caption: s.candidate ? candidateCaption(s.candidate, votes) : undefined }));

/** Fans pick their eleven of the gameweek; the most-voted eleven becomes the fans' Team of the Week. */
export function TeamOfTheWeekPage() {
  const { user } = useAuth();
  const v = useTeamVote();
  const [view, setView] = useState<'mine' | 'fans'>('mine');
  const [pos, setPos] = useState<Position>('GK');
  if (v.poll.isLoading) return <Loading />;
  if (v.poll.error) return <ErrorBox error={v.poll.error} />;
  const p = v.data;
  if (!p)
    return (
      <div className="card">
        <Empty icon={<Trophy className="h-10 w-10" />} title="No vote open yet">
          Voting for the Team of the Week opens when a gameweek&apos;s matches are over.
        </Empty>
      </div>
    );
  const picking = v.editing && view === 'mine';
  return (
    <div>
      <PageHeader title="Fans’ Team of the Week" subtitle={`${p.gameweek.name}. ${p.totalVotes} ${p.totalVotes === 1 ? 'fan has' : 'fans have'} voted.`} actions={<ShareButton item={shareTeamVote(p.gameweek.name, !!p.myTeam)} />} />
      <div className="mb-4 max-w-xs">
        <Tabs value={view} onChange={setView} options={[{ value: 'mine', label: 'My eleven' }, { value: 'fans', label: 'Fans’ eleven' }]} />
      </div>
      <div className={clsx('grid gap-5 [&>*]:min-w-0', picking && 'lg:grid-cols-[minmax(0,1fr)_380px]')}>
        <div className={clsx('space-y-3', !picking && 'mx-auto w-full max-w-2xl')}>
          {view === 'fans' ? (
            v.fansXI ? (
              <>
                <Pitch starters={toPitch(v.fansXI, true)} />
                <p className="text-center text-sm text-ink/60">{p.fansTeam!.formation}. Each figure is the share of voters who picked that player.</p>
              </>
            ) : (
              <div className="card">
                <Empty icon={<Trophy className="h-10 w-10" />} title="No votes yet">The fans&apos; eleven appears after the first vote.</Empty>
              </div>
            )
          ) : (
            <>
              {picking && (
                <div className="scrollbar-none flex gap-1.5 overflow-x-auto" role="group" aria-label="Formation">
                  {p.formations.map((f) => (
                    <button key={f} onClick={() => v.setFormation(f)} aria-pressed={f === v.formation} className={clsx('shrink-0 rounded-lg px-3 py-1.5 text-sm font-bold tabular-nums', f === v.formation ? 'bg-ink text-white' : 'bg-ink/5 text-ink/70 hover:bg-ink/10')}>
                      {f}
                    </button>
                  ))}
                </div>
              )}
              <Pitch
                starters={toPitch(v.myXI, false)}
                onSelect={
                  picking
                    ? (key) => {
                        const slot = v.myXI.find((s) => s.key === key)!;
                        setPos(slot.position);
                        if (slot.candidate) v.toggle(slot.candidate.player.id);
                      }
                    : undefined
                }
              />
              {picking ? (
                <div>
                  {user ? (
                    <button className="btn-primary w-full" disabled={!v.complete || v.save.isPending} onClick={() => v.save.mutate()}>
                      {v.complete ? (v.save.isPending ? 'Sending your vote…' : 'Send my vote') : `Pick ${11 - v.picks.length} more`}
                    </button>
                  ) : (
                    <Link to="/login?next=/team-of-the-week" className="btn-primary w-full">
                      Sign in to vote
                    </Link>
                  )}
                </div>
              ) : (
                <div className="card flex flex-wrap items-center gap-3 p-4">
                  <Check className="h-5 w-5 text-win" />
                  <span className="flex-1 text-sm">Your vote is in. You can change it until the next gameweek&apos;s vote opens.</span>
                  <button className="btn-ghost" onClick={v.startEditing}>Change my eleven</button>
                </div>
              )}
              {v.save.error && <ErrorBox error={errorMessage(v.save.error)} />}
            </>
          )}
        </div>
        {picking && (
          <section className="card self-start p-3">
            <Tabs value={pos} onChange={setPos} options={POSITIONS.map((x) => ({ value: x, label: x === 'GK' ? 'Keepers' : `${POSITION_LABELS[x]}s` }))} />
            <ul className="mt-2 max-h-[560px] divide-y divide-ink/5 overflow-y-auto">
              {p.candidates
                .filter((c) => c.player.position === pos)
                .map((c) => {
                  const on = v.picks.includes(c.player.id);
                  const full = !on && v.lineFull(pos);
                  return (
                    <li key={c.player.id}>
                      <button onClick={() => v.toggle(c.player.id)} disabled={full} aria-pressed={on} className={clsx('flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left', on ? 'bg-pitch/10' : 'hover:bg-ink/5', full && 'opacity-40')}>
                        <ClubCrest club={c.player.club} size={30} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">
                            {c.player.firstName} {c.player.lastName}
                          </span>
                          <span className="block truncate text-xs text-ink/60">
                            {c.match}
                            {c.points != null && ` · ${c.points} pts`}
                          </span>
                        </span>
                        <span className={clsx('flex h-7 w-7 items-center justify-center rounded-full', on ? 'bg-pitch text-white' : 'bg-ink/5')}>{on ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</span>
                      </button>
                    </li>
                  );
                })}
            </ul>
            <p className="mt-2 px-2 text-xs text-ink/60">{pollBasisNote(p)}</p>
          </section>
        )}
      </div>
    </div>
  );
}
