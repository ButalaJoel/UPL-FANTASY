import {
  BRAND, dateTime, defaultMatchTab, describeEvent, emptyMatchNote, EVENT_ICON, goalsAndAssists, isFinished, isLive, lineupMarks, matchLineup, matchScorers, matchStatRows, matchStatusLabel, matchTimeline, playerName, playerOfTheMatch,
  resultFor, shareMatch, shortName, unverifiedCount, useMatch, useMatchClock, useMatchContext, useMatchRoom, type Fixture, type LineupPlayer, type MatchContext, type MatchStateResponse, type MatchTab,
} from '@kiwanja/client';
import clsx from 'clsx';
import { CalendarDays, MapPin, Star } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ClubCrest } from '../../components/brand';
import { FixtureRow } from '../../components/FixtureRow';
import { NewsRow } from '../../components/news';
import { Pitch } from '../../components/Pitch';
import { FormPills, LeagueTable } from '../../components/season';
import { ShareButton } from '../../components/ShareButton';
import { Countdown, Empty, ErrorBox, Loading, OriginBadge, StatusChip, Tabs } from '../../components/ui';

const SIDES = ['HOME', 'AWAY'] as const;

export function MatchCentrePage() {
  const { id } = useParams();
  // A new match starts on its own default tab.
  return <MatchCentre key={id} id={id} />;
}

function MatchCentre({ id }: { id: string | undefined }) {
  useMatchRoom(id);
  const { data, isLoading, error } = useMatch(id);
  const context = useMatchContext(id);
  const clock = useMatchClock(data);
  const [picked, setTab] = useState<MatchTab | null>(null);
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  const f = data.fixture;
  const live = isLive(f.status);
  const started = live || isFinished(f.status);
  const tab = picked ?? defaultMatchTab(f.status);
  const scorers = matchScorers(data.events);
  const pending = unverifiedCount(data.events);
  return (
    <div className="space-y-5">
      {/* No overflow-hidden here: the share menu opens over the edge. */}
      <section className="rounded-3xl bg-ink text-white shadow-card">
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <span className="text-sm text-white/70">{f.gameweek?.name}</span>
          <div className="flex items-center gap-2">
            <OriginBadge origin={f.origin} />
            <ShareButton item={shareMatch(f)} light />
          </div>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3 px-4 pb-4 pt-5">
          <TeamHead club={f.homeClub} />
          <div className="text-center">
            {started ? (
              <div className="font-display text-5xl font-extrabold tabular-nums md:text-6xl">
                {f.homeScore}
                <span className="mx-2 text-white/40">-</span>
                {f.awayScore}
              </div>
            ) : (
              <div className="font-display text-3xl font-extrabold tabular-nums md:text-5xl">{new Date(f.kickoffAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</div>
            )}
            <div className={clsx('mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold', live ? 'bg-clay' : 'bg-white/10')}>
              {live && <span className="h-2 w-2 animate-pulse rounded-full bg-white motion-reduce:animate-none" />}
              {f.status === 'FIRST_HALF' || f.status === 'SECOND_HALF' ? clock.label : f.status === 'SCHEDULED' && new Date(f.kickoffAt).getTime() > Date.now() ? <Countdown to={f.kickoffAt} /> : matchStatusLabel(f.status)}
            </div>
          </div>
          <TeamHead club={f.awayClub} />
        </div>
        {(scorers.HOME.length > 0 || scorers.AWAY.length > 0) && (
          <div className="grid grid-cols-2 gap-8 px-5 pb-4 text-sm text-white/85">
            {SIDES.map((side) => (
              <ul key={side} className={clsx('space-y-0.5', side === 'HOME' && 'text-right')}>
                {scorers[side].map((s) => (
                  <li key={s.key}>
                    {s.icon === 'red' && '🟥 '}
                    {s.text}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-white/10 px-5 py-2.5 text-xs text-white/70">
          <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> {dateTime(f.kickoffAt)}</span>
          {f.venue && <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {f.venue}</span>}
          {pending > 0 && <span>{pending} {pending === 1 ? 'event is' : 'events are'} waiting for a second check</span>}
        </div>
      </section>

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'timeline', label: 'Timeline' },
          { value: 'lineups', label: 'Line-ups' },
          { value: 'stats', label: 'Stats' },
          { value: 'points', label: 'Fantasy points' },
        ]}
      />
      {tab === 'overview' && <Overview data={data} context={context.data} loading={context.isLoading} error={context.error} />}
      {tab === 'timeline' && <Timeline data={data} />}
      {tab === 'lineups' && <Lineups data={data} />}
      {tab === 'stats' && <Stats data={data} />}
      {tab === 'points' && <Points data={data} />}
    </div>
  );
}

function TeamHead({ club }: { club: MatchStateResponse['fixture']['homeClub'] }) {
  return (
    <Link to={`/clubs/${club.id}`} className="flex flex-col items-center gap-2 text-center hover:underline">
      <ClubCrest club={club} size={56} />
      <span className="font-display text-sm font-bold md:text-lg">{club.name}</span>
    </Link>
  );
}

function FormRow({ club, form }: { club: { id: string; name: string; shortName: string; primaryColor: string; secondaryColor: string }; form: Fixture[] }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <ClubCrest club={club} size={28} />
      <span className="min-w-0 flex-1 truncate font-semibold">{club.name}</span>
      <FormPills form={form.map((m) => resultFor(m, club.id))} size="md" />
    </div>
  );
}

function Overview({ data, context, loading, error }: { data: MatchStateResponse; context?: MatchContext; loading: boolean; error: unknown }) {
  const f = data.fixture;
  const motm = playerOfTheMatch(data.events);
  if (loading) return <Loading />;
  if (error || !context) return <ErrorBox error={error} />;
  const rows = [context.home.standing, context.away.standing].filter((r) => r != null).sort((a, b) => a.position - b.position);
  const watch = [...context.home.toWatch.map((p) => ({ p, club: f.homeClub })), ...context.away.toWatch.map((p) => ({ p, club: f.awayClub }))];
  return (
    <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
      {motm && (
        <Link to={`/players/${motm.id}`} className="card flex items-center gap-4 p-4 lg:col-span-2">
          <Star className="h-8 w-8 fill-gold text-gold" />
          <span>
            <span className="block text-sm text-ink/60">Player of the match</span>
            <span className="block font-display text-xl font-extrabold">{playerName(motm)}</span>
          </span>
        </Link>
      )}
      <section className="card p-4">
        <h2 className="mb-1 font-display text-lg font-bold">Form before this match</h2>
        <FormRow club={f.homeClub} form={context.home.form} />
        <FormRow club={f.awayClub} form={context.away.form} />
      </section>
      <section className="card overflow-hidden">
        <h2 className="p-4 pb-1 font-display text-lg font-bold">In the table now</h2>
        <LeagueTable rows={rows} size={context.clubs} compact />
      </section>
      <section className="card p-4">
        <h2 className="mb-1 font-display text-lg font-bold">Earlier meetings</h2>
        {context.headToHead.length ? context.headToHead.map((m) => <FixtureRow key={m.id} f={m} />) : <p className="py-3 text-sm text-ink/60">No earlier meetings in our records.</p>}
      </section>
      <section className="card p-4">
        <h2 className="mb-1 font-display text-lg font-bold">Players to watch</h2>
        {watch.length ? (
          watch.map(({ p, club }) => (
            <Link key={p.id} to={`/players/${p.id}`} className="flex items-center gap-3 rounded-lg px-1 py-2 hover:bg-ink/5">
              <ClubCrest club={club} size={26} />
              <span className="min-w-0 flex-1 truncate font-semibold">{playerName(p)}</span>
              <span className="text-sm tabular-nums text-ink/70">{goalsAndAssists(p)}</span>
            </Link>
          ))
        ) : (
          <p className="py-3 text-sm text-ink/60">No goals or assists recorded for either squad this season.</p>
        )}
      </section>
      {context.news.length > 0 && (
        <section className="card p-3 lg:col-span-2">
          <h2 className="px-2 pt-1 font-display text-lg font-bold">Club news</h2>
          <div className="grid gap-1 md:grid-cols-2">
            {context.news.map((a) => (
              <NewsRow key={a.id} a={a} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Timeline({ data }: { data: MatchStateResponse }) {
  const events = matchTimeline(data.events);
  if (!events.length)
    return (
      <div className="card">
        <Empty title="No events">{emptyMatchNote(data.fixture.status)}</Empty>
      </div>
    );
  return (
    <ol className="card space-y-1 p-3 sm:p-4">
      {events.map((e) => {
        const d = describeEvent(e);
        if (d.kind === 'period') return <li key={e.id} className="rounded-lg bg-ink/5 py-1.5 text-center text-sm font-bold capitalize text-ink/70">{d.main}</li>;
        const away = e.side === 'AWAY';
        return (
          <li key={e.id} className={clsx('flex items-center gap-3 rounded-xl px-2 py-2', away && 'flex-row-reverse text-right', e.score && 'bg-gold-50')}>
            <span className="w-10 shrink-0 text-center text-sm font-bold tabular-nums text-ink/60">{e.minute}'</span>
            <span className="text-lg">{EVENT_ICON[e.code] ?? '•'}</span>
            <span className="min-w-0 flex-1 text-sm">
              <b className={clsx(d.kind === 'sub' && 'text-win-700')}>{d.main}</b> {d.detail && <span className={d.kind === 'sub' ? 'text-clay' : 'text-ink/60'}>{d.detail}</span>}
            </span>
            {e.score && <span className="rounded-lg bg-ink px-2 py-0.5 font-display text-sm font-bold tabular-nums text-white">{e.score}</span>}
            {e.status !== 'VERIFIED' && <StatusChip status={e.status} />}
          </li>
        );
      })}
    </ol>
  );
}

function PlayerLine({ p }: { p: LineupPlayer }) {
  return (
    <Link to={`/players/${p.id}`} className="flex items-center gap-2 rounded-lg px-1 py-1.5 text-sm hover:bg-ink/5">
      <span className="w-6 text-right text-xs tabular-nums text-ink/60">{p.number}</span>
      <span className="w-9 text-xs font-semibold text-ink/60">{p.player.position}</span>
      <span className="min-w-0 flex-1 truncate">{playerName(p.player)}</span>
      <span className="text-xs text-ink/70">{lineupMarks(p)}</span>
    </Link>
  );
}

function Lineups({ data }: { data: MatchStateResponse }) {
  const nav = useNavigate();
  const f = data.fixture;
  if (!data.squad.length)
    return (
      <div className="card">
        <Empty title="No line-ups">{isFinished(f.status) ? emptyMatchNote(f.status) : 'Line-ups usually arrive about an hour before kick-off.'}</Empty>
      </div>
    );
  return (
    <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
      {SIDES.map((side) => {
        const club = side === 'HOME' ? f.homeClub : f.awayClub;
        const l = matchLineup(data, side);
        return (
          <section key={side} className="space-y-3">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <ClubCrest club={club} size={26} /> <span className="flex-1">{club.name}</span> {l.formation && <span className="tabular-nums text-ink/60">{l.formation}</span>}
            </h2>
            {l.formation ? (
              <Pitch starters={l.starters.map((p) => ({ key: p.id, position: p.player.position, name: shortName(p.player), club, caption: lineupMarks(p) || (p.number != null ? `#${p.number}` : p.player.position) }))} onSelect={(id) => nav(`/players/${id}`)} />
            ) : (
              <div className="card p-4">{l.starters.length ? l.starters.map((p) => <PlayerLine key={p.id} p={p} />) : <p className="text-sm text-ink/60">Line-up not in yet.</p>}</div>
            )}
            {l.bench.length > 0 && (
              <div className="card p-4">
                <h3 className="mb-1 font-semibold">Substitutes</h3>
                {l.bench.map((p) => (
                  <PlayerLine key={p.id} p={p} />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Stats({ data }: { data: MatchStateResponse }) {
  const f = data.fixture;
  const rows = matchStatRows(data);
  if (!rows.length)
    return (
      <div className="card">
        <Empty title="No stats">{emptyMatchNote(f.status)}</Empty>
      </div>
    );
  return (
    <section className="card p-4">
      <div className="mb-2 flex justify-between">
        <ClubCrest club={f.homeClub} size={28} />
        <ClubCrest club={f.awayClub} size={28} />
      </div>
      {rows.map((r) => (
        <div key={r.key} className="py-2">
          <div className="mb-1 flex justify-between text-sm">
            <b className="tabular-nums">{r.home}</b>
            <span className="text-ink/70">{r.label}</span>
            <b className="tabular-nums">{r.away}</b>
          </div>
          <div className="flex h-2 gap-1">
            <div style={{ width: `${r.homeShare * 100}%`, background: f.homeClub.primaryColor }} className="rounded-full ring-1 ring-inset ring-ink/15" />
            <div style={{ width: `${(1 - r.homeShare) * 100}%`, background: f.awayClub.primaryColor }} className="rounded-full ring-1 ring-inset ring-ink/15" />
          </div>
        </div>
      ))}
      <p className="mt-3 text-xs text-ink/60">Collected by {BRAND.analysts}. Possession is not collected yet.</p>
    </section>
  );
}

function Points({ data }: { data: MatchStateResponse }) {
  if (!data.points.length)
    return (
      <div className="card">
        <Empty title="No fantasy points">{emptyMatchNote(data.fixture.status)}</Empty>
      </div>
    );
  return (
    <section className="card overflow-x-auto p-4">
      <table className="table">
        <thead>
          <tr>
            <th>Player</th>
            <th className="text-right">Min</th>
            <th>Breakdown</th>
            <th className="text-right">Points</th>
            <th className="text-right">Confirmed</th>
          </tr>
        </thead>
        <tbody>
          {data.points.map((p) => (
            <tr key={p.playerId}>
              <td>
                <Link to={`/players/${p.playerId}`} className="font-semibold hover:text-pitch">
                  {shortName(p.player)}
                </Link>
              </td>
              <td className="text-right tabular-nums">{p.minutes}</td>
              <td className="whitespace-normal text-xs text-ink/60">{p.provisionalBreakdown.map((l) => `${l.label} ${l.points > 0 ? '+' : ''}${l.points}`).join(' · ')}</td>
              <td className="text-right font-bold tabular-nums">{p.provisionalPoints}</td>
              <td className="text-right tabular-nums text-pitch">{p.confirmedPoints}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
