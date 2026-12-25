import { POSITION_LABELS, POSITIONS } from '@kiwanja/core';
import { shareClub, useClub, type ClubLeader, type Fixture } from '@kiwanja/client';
import clsx from 'clsx';
import { ArrowLeft, Bell, MapPin, Radio, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AvailabilityFlag } from '../../components/Availability';
import { ClubCrest, Shirt } from '../../components/brand';
import { ClubNews } from '../../components/ClubNews';
import { ClubLinks } from '../../components/ClubLinks';
import { FixtureRow } from '../../components/FixtureRow';
import { FollowButton, FormPills, LeagueTable } from '../../components/season';
import { ShareButton } from '../../components/ShareButton';
import { Empty, ErrorBox, Loading, Stat, Tabs } from '../../components/ui';
import { dateTime, price, time } from '../../lib/format';

type Tab = 'overview' | 'news' | 'matches' | 'squad' | 'stats';

function FormStrip({ clubId, list, upcoming }: { clubId: string; list: (Fixture & { gameweek?: { number: number } | null })[]; upcoming?: boolean }) {
  if (!list.length) return <Empty title={upcoming ? 'No upcoming matches' : 'No results yet'} />;
  return (
    <div className="grid grid-cols-5 gap-2">
      {list.map((f) => {
        const home = f.homeClubId === clubId;
        const opp = home ? f.awayClub : f.homeClub;
        const us = home ? f.homeScore : f.awayScore;
        const them = home ? f.awayScore : f.homeScore;
        const tone = upcoming ? 'bg-ink/5 text-ink/70' : us > them ? 'bg-win text-white' : us < them ? 'bg-clay text-white' : 'bg-ink/10 text-ink';
        return (
          <Link key={f.id} to={`/match/${f.id}`} className="flex flex-col items-center gap-1 rounded-xl p-1 text-center hover:bg-ink/5">
            <span className="text-[10px] font-semibold text-ink/50">GW{f.gameweek?.number ?? '-'}</span>
            <ClubCrest club={opp} size={30} />
            <span className="text-[11px] font-bold">
              {opp.shortName} ({home ? 'H' : 'A'})
            </span>
            <span className={clsx('w-full rounded-md py-0.5 text-xs font-bold tabular-nums', tone)}>{upcoming ? time(f.kickoffAt) : `${f.homeScore} - ${f.awayScore}`}</span>
          </Link>
        );
      })}
    </div>
  );
}

function Leaders({ title, rows }: { title: string; rows: ClubLeader[] }) {
  return (
    <section className="card p-4">
      <h3 className="mb-2 font-display font-bold">{title}</h3>
      {rows.length ? (
        <ol className="space-y-1">
          {rows.map((r, i) => (
            <li key={r.id}>
              <Link to={`/players/${r.id}`} className="flex items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-ink/5">
                <span className="w-4 text-xs text-ink/40">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {r.firstName} {r.lastName} <span className="text-xs font-normal text-ink/40">{r.position}</span>
                </span>
                <b className="tabular-nums">{r.value}</b>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-ink/40">No data yet.</p>
      )}
    </section>
  );
}

export function ClubPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useClub(id);
  const [tab, setTab] = useState<Tab>('overview');
  const [formView, setFormView] = useState<'previous' | 'upcoming'>('previous');
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  const { club, standing } = data;
  const next = data.live ?? data.nextFixture;
  const results = [...data.fixtures].filter((f) => ['FULL_TIME', 'COMPLETED', 'PUBLISHED'].includes(f.status)).reverse();
  const coming = data.fixtures.filter((f) => !['FULL_TIME', 'COMPLETED', 'PUBLISHED'].includes(f.status));
  return (
    <div className="space-y-5">
      <div className="relative rounded-3xl text-white shadow-card" style={{ background: `linear-gradient(135deg, ${club.primaryColor} 0%, ${club.primaryColor} 45%, #0A1F3C 100%)` }}>
        <div className="flex items-center justify-between p-4">
          <Link to="/table" className="rounded-full bg-black/20 p-2 hover:bg-black/30" aria-label="Back to the table">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/alerts" className="rounded-full bg-white/15 p-2 ring-1 ring-white/40 hover:bg-white/25" aria-label="Club alerts" title="Club alerts">
              <Bell className="h-4 w-4" />
            </Link>
            <ShareButton item={shareClub(club)} light />
            <FollowButton kind="club" id={club.id} light />
          </div>
        </div>
        <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:pb-6">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <div className="shrink-0 rounded-3xl bg-white/90 p-2.5 shadow-lg">
              <ClubCrest club={club} size={72} />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-extrabold leading-tight md:text-4xl">{club.name}</h1>
              <div className="mt-1.5 space-y-0.5 text-sm text-white/80">
                {club.stadium && (
                  <div className="flex items-start gap-1">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" /> <span>{club.stadium}</span>
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <Users className="h-4 w-4" /> {club.city ? `${club.city} · ` : ''}
                  {club.followers} following
                </div>
              </div>
            </div>
          </div>
          {standing && (
            <div className="flex items-baseline gap-2 rounded-2xl bg-black/25 px-5 py-2.5 ring-1 ring-white/20 sm:block sm:text-center">
              <div className="font-display text-3xl font-extrabold sm:text-4xl">{standing.position}</div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-white/70">in the UPL · {standing.points} pts · {standing.played} played</div>
            </div>
          )}
        </div>
      </div>

      <ClubLinks clubName={club.name} />

      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'news', label: 'News' },
          { value: 'matches', label: 'Matches' },
          { value: 'squad', label: `Squad (${data.squad.length})` },
          { value: 'stats', label: 'Stats' },
        ]}
      />

      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
          <section className="card p-4">
            <h2 className="mb-2 flex items-center gap-2 font-display text-lg font-bold">
              {data.live && <Radio className="h-4 w-4 animate-pulse text-clay" />}
              {data.live ? 'Live now' : 'Next match'}
            </h2>
            {next ? (
              <>
                <FixtureRow f={next} />
                <p className="mt-1 text-center text-xs text-ink/50">
                  {dateTime(next.kickoffAt)}
                  {next.venue ? ` · ${next.venue}` : ''}
                </p>
              </>
            ) : (
              <Empty title="No match scheduled" />
            )}
          </section>
          <section className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Team form</h2>
              <div className="flex rounded-full bg-ink/5 p-0.5 text-xs font-semibold">
                {(['previous', 'upcoming'] as const).map((v) => (
                  <button key={v} onClick={() => setFormView(v)} className={clsx('rounded-full px-3 py-1 capitalize', formView === v ? 'bg-white shadow' : 'text-ink/60')}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <FormStrip clubId={club.id} list={formView === 'previous' ? data.recent : data.upcoming} upcoming={formView === 'upcoming'} />
          </section>
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between p-4 pb-0">
              <h2 className="font-display text-lg font-bold">Table</h2>
              <Link to="/table" className="text-sm font-semibold text-pitch">
                Full table
              </Link>
            </div>
            <LeagueTable rows={data.table} highlight={club.id} around={club.id} compact />
          </section>
          <Leaders title="Top scorers" rows={data.leaders.goals} />
        </div>
      )}

      {tab === 'news' && <ClubNews clubId={club.id} clubName={club.name} />}

      {tab === 'matches' && (
        <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
          <section className="card p-3">
            <h2 className="mb-1 px-2 font-display text-lg font-bold">Fixtures</h2>
            {coming.length ? coming.map((f) => <div key={f.id}><div className="px-2 pt-2 text-[11px] font-semibold uppercase text-ink/40">{dateTime(f.kickoffAt)}</div><FixtureRow f={f} /></div>) : <Empty title="No fixtures left" />}
          </section>
          <section className="card p-3">
            <h2 className="mb-1 px-2 font-display text-lg font-bold">Results</h2>
            {results.length ? results.map((f) => <FixtureRow key={f.id} f={f} />) : <Empty title="No results yet" />}
          </section>
        </div>
      )}

      {tab === 'squad' && (
        <div className="space-y-5">
          {POSITIONS.map((pos) => {
            const list = data.squad.filter((p) => p.position === pos);
            if (!list.length) return null;
            return (
              <section key={pos}>
                <h2 className="mb-2 font-display text-lg font-bold">{POSITION_LABELS[pos]}s</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((p) => (
                    <Link key={p.id} to={`/players/${p.id}`} className="card flex items-center gap-3 p-3 hover:ring-pitch/40">
                      <Shirt primary={club.primaryColor} secondary={club.secondaryColor} gk={p.position === 'GK'} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 truncate font-semibold">
                          {p.firstName} {p.lastName} <AvailabilityFlag player={p} />
                        </span>
                        <span className="text-xs text-ink/50">
                          #{p.shirtNumber ?? '-'} · {price(p.price)} · {p.seasonStats?.appearances ?? 0} apps · {p.seasonStats?.goals ?? 0} goals
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {tab === 'stats' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            <Stat accent label="Points" value={standing?.points ?? 0} hint={`${standing?.played ?? 0} played`} />
            <Stat label="Won / drawn / lost" value={`${standing?.won ?? 0} / ${standing?.drawn ?? 0} / ${standing?.lost ?? 0}`} />
            <Stat label="Goals scored" value={data.totals.goalsFor} />
            <Stat label="Goals conceded" value={data.totals.goalsAgainst} />
            <Stat label="Clean sheets" value={data.totals.cleanSheets} />
            <Stat label="Yellow / red" value={`${data.totals.yellowCards} / ${data.totals.redCards}`} />
          </div>
          {standing && (
            <div className="card flex items-center gap-3 p-4">
              <span className="text-sm font-semibold">Last 5</span>
              <FormPills form={standing.form} size="md" />
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Leaders title="Goals" rows={data.leaders.goals} />
            <Leaders title="Assists" rows={data.leaders.assists} />
            <Leaders title="Appearances" rows={data.leaders.appearances} />
            <Leaders title="Yellow cards" rows={data.leaders.yellowCards} />
          </div>
          <p className="text-xs text-ink/40">Season totals from the official UPL player list, topped up by our own match analysts.</p>
        </div>
      )}
    </div>
  );
}
