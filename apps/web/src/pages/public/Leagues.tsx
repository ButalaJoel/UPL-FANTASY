import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { groupLeagues, inviteLink, inviteMessage, movement, useLeagueByCode, useLeagueMutations, whatsappLink, type League, type LeagueResponse, type StandingsRow } from '@kiwanja/client';
import clsx from 'clsx';
import { Check, ChevronRight, Copy, Crown, Globe, KeyRound, Link2, Lock, LogOut, MessageCircle, Plus, Settings, Swords, Trophy, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Avatar, ClubCrest } from '../../components/brand';
import { Empty, ErrorBox, Field, Loading, Modal, PageHeader, Tabs } from '../../components/ui';
import { useAuth } from '../../hooks/auth';
import { api } from '../../lib/api';
import type { Standings } from './Home';

/** FPL-style arrow: green up, red down, grey for no change. */
export function RankMove({ rank, lastRank }: { rank: number | null | undefined; lastRank: number | null | undefined }) {
  const m = movement(rank, lastRank);
  if (m === 'none') return <span className="inline-block w-4" />;
  return (
    <span
      title={m === 'same' ? 'No change' : `${m === 'up' ? 'Up' : 'Down'} from ${lastRank}`}
      className={clsx('inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black text-white', m === 'up' ? 'bg-win' : m === 'down' ? 'bg-clay' : 'bg-ink/25')}
    >
      {m === 'up' ? '▲' : m === 'down' ? '▼' : '●'}
    </span>
  );
}

function LeagueIcon({ l }: { l: League }) {
  if (l.club) return <ClubCrest club={l.club} size={26} />;
  const icon = l.type === 'H2H' ? <Swords className="h-4 w-4" /> : l.isSystem ? <Crown className="h-4 w-4" /> : l.visibility === 'PRIVATE' ? <Lock className="h-4 w-4" /> : <Globe className="h-4 w-4" />;
  return <span className={clsx('flex h-[26px] w-[26px] items-center justify-center rounded-lg', l.type === 'H2H' ? 'bg-clay-50 text-clay' : l.isSystem ? 'bg-gold-50 text-gold-600' : 'bg-pitch-50 text-pitch')}>{icon}</span>;
}

export function LeaguesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: ['leagues', 'mine'], queryFn: () => api<{ leagues: League[]; cups: { id: string; name: string; status: string }[] }>('/leagues/mine'), enabled: !!user });
  const pub = useQuery({ queryKey: ['leagues', 'public'], queryFn: () => api<League[]>('/leagues/public') });
  const cups = useQuery({ queryKey: ['leagues', 'cups'], queryFn: () => api<{ id: string; name: string; status: string; startGameweek: number; league: { name: string } | null }[]>('/leagues/cups/all') });
  const [sheet, setSheet] = useState<'create' | 'join' | null>(null);
  const myIds = new Set(mine.data?.leagues.map((l) => l.id));
  const joinPublic = useMutation({ mutationFn: (id: string) => api(`/leagues/${id}/join`, { method: 'POST' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['leagues'] }) });
  const groups = groupLeagues(mine.data?.leagues ?? []);
  const hasClubLeague = mine.data?.leagues.some((l) => l.clubId);
  const openPublic = (pub.data ?? []).filter((l) => !myIds.has(l.id));

  return (
    <div>
      <section className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-pitch-700 via-pitch to-pitch-600 p-5 text-white shadow-card sm:p-6">
        <div className="pointer-events-none absolute -top-10 right-24 h-32 w-4 rotate-[28deg] rounded bg-gold" aria-hidden />
        <div className="pointer-events-none absolute -top-10 right-12 h-32 w-4 rotate-[28deg] rounded bg-gold/50" aria-hidden />
        <div className="relative">
          <div className="text-xs font-bold uppercase tracking-widest text-gold">Leagues &amp; cups</div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Beat your friends</h1>
          <p className="max-w-xl text-sm text-white/70">Classic leagues rank by total points. Head-to-head pits you against one rival a week. Share a code on WhatsApp to bring friends in.</p>
          {user && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn bg-gold text-ink hover:bg-gold-600" onClick={() => setSheet('create')}>
                <Plus className="h-4 w-4" /> Create a league
              </button>
              <button className="btn bg-white/15 text-white hover:bg-white/25" onClick={() => setSheet('join')}>
                <KeyRound className="h-4 w-4" /> Join with a code
              </button>
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          {!user ? (
            <div className="card p-5">
              <Empty title="Sign in to see your leagues">
                <Link to="/login" className="font-semibold text-pitch">
                  Sign in
                </Link>{' '}
                or{' '}
                <Link to="/register" className="font-semibold text-pitch">
                  create an account
                </Link>{' '}
                to create and join leagues.
              </Empty>
            </div>
          ) : mine.isLoading ? (
            <Loading />
          ) : groups.length ? (
            groups.map((g) => (
              <section key={g.key} className="card overflow-hidden">
                <div className="flex items-baseline justify-between gap-2 px-4 pt-4">
                  <h2 className="font-display text-lg font-bold">{g.title}</h2>
                </div>
                <p className="px-4 pb-2 text-xs text-ink/50">{g.help}</p>
                <div className="grid grid-cols-[1fr_88px_64px_20px] gap-2 border-y border-ink/5 bg-paper px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink/50">
                  <span>League</span>
                  <span className="text-right">Current rank</span>
                  <span className="text-right">Last rank</span>
                  <span />
                </div>
                {g.leagues.map((l) => (
                  <Link key={l.id} to={`/leagues/${l.id}`} className="grid grid-cols-[1fr_88px_64px_20px] items-center gap-2 border-b border-ink/5 px-4 py-2.5 hover:bg-pitch-50/50">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <LeagueIcon l={l} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{l.name}</span>
                        <span className="block text-xs text-ink/50">
                          {l._count.members} {l._count.members === 1 ? 'team' : 'teams'}{l.isOwner ? ' · you are admin' : ''}
                        </span>
                      </span>
                    </span>
                    <span className="flex items-center justify-end gap-1.5 font-display font-bold tabular-nums">
                      <RankMove rank={l.myRank} lastRank={l.myLastRank} />
                      {l.myRank ? l.myRank.toLocaleString() : '-'}
                    </span>
                    <span className="text-right text-sm tabular-nums text-ink/50">{l.myLastRank?.toLocaleString() ?? '-'}</span>
                    <ChevronRight className="h-4 w-4 text-ink/30" />
                  </Link>
                ))}
                {g.key === 'GENERAL' && !hasClubLeague && (
                  <Link to="/profile" className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-pitch hover:bg-pitch-50/50">
                    <Users className="h-4 w-4" /> Pick your favourite club to join its fans league
                  </Link>
                )}
              </section>
            ))
          ) : (
            <div className="card p-5">
              <Empty title="No leagues yet">
                <Link to="/create-team" className="font-semibold text-pitch">
                  Pick your squad
                </Link>{' '}
                first, then create or join a league.
              </Empty>
            </div>
          )}
        </div>

        <div className="space-y-5">
          <section className="card p-4">
            <h2 className="font-display text-lg font-bold">Public leagues to join</h2>
            <p className="mb-2 text-xs text-ink/50">Open to everyone. Anyone can join until the season ends.</p>
            {openPublic.length ? (
              <ul className="divide-y divide-ink/5">
                {openPublic.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 py-2.5">
                    <LeagueIcon l={l} />
                    <Link to={`/leagues/${l.id}`} className="min-w-0 flex-1 truncate font-semibold hover:text-pitch">
                      {l.name}
                    </Link>
                    <span className="text-xs text-ink/50">{l._count.members} teams</span>
                    {user && (
                      <button className="btn-ghost px-3 py-1 text-xs" disabled={joinPublic.isPending} onClick={() => joinPublic.mutate(l.id)}>
                        Join
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink/50">{pub.data?.length ? "You're in every public league." : 'No public leagues yet.'}</p>
            )}
            <ErrorBox error={joinPublic.error} />
          </section>
          <section className="card p-4">
            <h2 className="mb-2 flex items-center gap-2 font-display text-lg font-bold">
              <Trophy className="h-5 w-5 text-gold" /> Cups
            </h2>
            {cups.data?.length ? (
              cups.data.map((c) => (
                <Link key={c.id} to={`/cups/${c.id}`} className="flex items-center justify-between border-b border-ink/5 py-2 hover:text-pitch">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-xs text-ink/50">
                    from GW{c.startGameweek} · {c.status.toLowerCase()}
                  </span>
                </Link>
              ))
            ) : (
              <p className="text-sm text-ink/50">Cups start later in the season: a knockout where your gameweek score takes on one rival.</p>
            )}
          </section>
        </div>
      </div>
      <CreateLeague open={sheet === 'create'} onClose={() => setSheet(null)} />
      <JoinLeague open={sheet === 'join'} onClose={() => setSheet(null)} />
    </div>
  );
}

/** Copy code, copy link and WhatsApp share for a league. */
export function InviteBox({ league }: { league: Pick<League, 'name' | 'code'> }) {
  const [copied, setCopied] = useState<string | null>(null);
  const origin = window.location.origin;
  const copy = (what: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  };
  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-ink p-4 text-center text-white">
        <div className="text-[11px] font-bold uppercase tracking-widest text-gold">League code</div>
        <div className="font-mono text-3xl font-bold tracking-[0.3em]">{league.code}</div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button className="btn-ghost px-2 text-xs" onClick={() => copy('code', league.code)}>
          {copied === 'code' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Code
        </button>
        <button className="btn-ghost px-2 text-xs" onClick={() => copy('link', inviteLink(league.code, origin))}>
          {copied === 'link' ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />} Link
        </button>
        <a className="btn px-2 text-xs bg-[#25D366] text-white hover:brightness-95" href={whatsappLink(inviteMessage(league, origin))} target="_blank" rel="noreferrer">
          <MessageCircle className="h-4 w-4" /> WhatsApp
        </a>
      </div>
    </div>
  );
}

function CreateLeague({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { create } = useLeagueMutations();
  const [name, setName] = useState('');
  const [type, setType] = useState<'CLASSIC' | 'H2H'>('CLASSIC');
  const close = () => {
    create.reset();
    setName('');
    onClose();
  };
  return (
    <Modal open={open} onClose={close} title={create.data ? 'League created' : 'Create a league'}>
      {create.data ? (
        <div className="space-y-4">
          <p className="text-sm">
            <b>{create.data.name}</b> is ready. Send the code or link to your friends: they join from Leagues &gt; Join.
          </p>
          <InviteBox league={create.data} />
          <Link to={`/leagues/${create.data.id}`} className="btn-primary w-full" onClick={close}>
            Open league
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="League name">
            <input className="input" value={name} maxLength={40} placeholder="e.g. Nakawa Office League" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Scoring">
            <div className="grid grid-cols-2 gap-2">
              {(['CLASSIC', 'H2H'] as const).map((t) => (
                <button key={t} onClick={() => setType(t)} className={clsx('rounded-xl p-3 text-left text-sm ring-1', type === t ? 'bg-pitch-50 ring-2 ring-pitch' : 'ring-ink/10')}>
                  <span className="flex items-center gap-1.5 font-bold">
                    {t === 'CLASSIC' ? <Trophy className="h-4 w-4 text-gold" /> : <Swords className="h-4 w-4 text-clay" />}
                    {t === 'CLASSIC' ? 'Classic' : 'Head-to-head'}
                  </span>
                  <span className="mt-1 block text-xs text-ink/60">{t === 'CLASSIC' ? 'Ranked by total points all season.' : 'Play one rival each gameweek: 3 points for a win.'}</span>
                </button>
              ))}
            </div>
          </Field>
          <p className="text-xs text-ink/50">The league is private: only people with the code can join. Scoring starts from the next gameweek.</p>
          <ErrorBox error={create.error} />
          <button className="btn-primary w-full" disabled={name.trim().length < 3 || create.isPending} onClick={() => create.mutate({ name: name.trim(), type })}>
            {create.isPending ? 'Creating…' : 'Create league'}
          </button>
        </div>
      )}
    </Modal>
  );
}

function JoinLeague({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { joinByCode } = useLeagueMutations();
  const [code, setCode] = useState('');
  const close = () => {
    joinByCode.reset();
    setCode('');
    onClose();
  };
  return (
    <Modal open={open} onClose={close} title="Join a private league">
      {joinByCode.data ? (
        <div className="space-y-3 text-center">
          <Check className="mx-auto h-10 w-10 rounded-full bg-win-50 p-2 text-win-700" />
          <p>
            You joined <b>{joinByCode.data.name}</b>.
          </p>
          <Link className="btn-primary w-full" to={`/leagues/${joinByCode.data.id}`} onClick={close}>
            Open league
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="League code" hint="Ask the league admin for the 6-letter code.">
            <input className="input text-center font-mono text-xl uppercase tracking-[0.3em]" value={code} maxLength={12} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </Field>
          <ErrorBox error={joinByCode.error} />
          <button className="btn-primary w-full" disabled={code.length < 4 || joinByCode.isPending} onClick={() => joinByCode.mutate(code)}>
            {joinByCode.isPending ? 'Joining…' : 'Join league'}
          </button>
        </div>
      )}
    </Modal>
  );
}

/** /leagues/join/:code: the page an invite link opens. */
export function JoinByLinkPage() {
  const { code } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, isLoading, error } = useLeagueByCode(code);
  const { joinByCode } = useLeagueMutations();
  if (isLoading) return <Loading />;
  if (error || !data) return <Empty title="That league code doesn't work">Check the link, or ask the league admin for a new code.</Empty>;
  return (
    <div className="mx-auto max-w-md">
      <div className="card space-y-4 p-6 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-pitch-50 text-pitch">{data.type === 'H2H' ? <Swords /> : <Trophy />}</div>
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-pitch">You're invited</div>
          <h1 className="font-display text-2xl font-bold">{data.name}</h1>
          <p className="text-sm text-ink/60">
            {data.type === 'H2H' ? 'Head-to-head' : 'Classic'} league · {data._count.members} teams{data.owner ? ` · run by ${data.owner.displayName}` : ''}
          </p>
        </div>
        <ErrorBox error={joinByCode.error} />
        {!user ? (
          <div className="grid gap-2">
            <Link to={`/register?next=/leagues/join/${code}`} className="btn-primary">
              Create an account to join
            </Link>
            <Link to={`/login?next=/leagues/join/${code}`} className="btn-ghost">
              I already have an account
            </Link>
          </div>
        ) : (
          <button className="btn-primary w-full" disabled={joinByCode.isPending} onClick={() => joinByCode.mutate(code!, { onSuccess: (l) => nav(`/leagues/${l.id}`) })}>
            {joinByCode.isPending ? 'Joining…' : `Join ${data.name}`}
          </button>
        )}
      </div>
    </div>
  );
}

interface H2HData {
  teams: Record<string, { id: string; name: string; user: { displayName: string; avatarColor: string; avatarUrl: string | null } }>;
  matches: { id: string; gameweekNumber: number; teamAId: string | null; teamBId: string | null; scoreA: number; scoreB: number; finished: boolean; live: boolean }[];
  table: { teamId: string; played: number; won: number; drawn: number; lost: number; pointsFor: number; leaguePoints: number }[];
}

export function LeaguePage() {
  const { id } = useParams();
  const { data, isLoading, error } = useQuery({ queryKey: ['leagues', id], queryFn: () => api<LeagueResponse>(`/leagues/${id}`) });
  const { leave } = useLeagueMutations();
  const nav = useNavigate();
  const [invite, setInvite] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  const l = data.league;
  const me = data.me;
  const canInvite = !l.isSystem && !!me?.isMember && !!l.code;
  return (
    <div>
      <section className="relative mb-5 overflow-hidden rounded-3xl bg-ink p-5 text-white shadow-card sm:p-6">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gold" aria-hidden />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            {l.club ? <ClubCrest club={l.club} size={52} /> : <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-gold">{l.type === 'H2H' ? <Swords /> : l.isSystem ? <Crown /> : <Trophy />}</span>}
            <div>
              <Link to="/leagues" className="text-xs font-bold uppercase tracking-widest text-gold hover:underline">
                Leagues
              </Link>
              <h1 className="font-display text-2xl font-bold sm:text-3xl">{l.name}</h1>
              <p className="text-sm text-white/60">
                {l.type === 'H2H' ? `Head-to-head · from GW${l.startGameweek}` : 'Classic'} · {l._count.members} {l._count.members === 1 ? 'team' : 'teams'}
                {l.owner ? ` · admin ${l.owner.displayName}` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canInvite && (
              <button className="btn bg-gold text-ink hover:bg-gold-600" onClick={() => setInvite(true)}>
                <Users className="h-4 w-4" /> Invite friends
              </button>
            )}
            {me?.isOwner && (
              <button className="btn bg-white/10 text-white hover:bg-white/20" onClick={() => setAdmin(true)}>
                <Settings className="h-4 w-4" /> Admin
              </button>
            )}
            {me?.canLeave && !me.isOwner && (
              <button className="btn bg-white/10 text-white hover:bg-white/20" onClick={() => setConfirmLeave(true)}>
                <LogOut className="h-4 w-4" /> Leave
              </button>
            )}
          </div>
        </div>
      </section>
      {data.standings && <ClassicTable s={data.standings} myTeamId={me?.teamId ?? null} />}
      {data.h2h && <H2HView h={data.h2h} />}
      <Modal open={invite} onClose={() => setInvite(false)} title={`Invite friends to ${l.name}`}>
        <InviteBox league={l} />
      </Modal>
      {me?.isOwner && <LeagueAdmin open={admin} onClose={() => setAdmin(false)} league={l} rows={data.standings?.rows ?? []} myTeamId={me.teamId} />}
      <Modal open={confirmLeave} onClose={() => setConfirmLeave(false)} title={`Leave ${l.name}?`}>
        <div className="space-y-3 text-sm">
          <p>Your team leaves this league's table. You can join again later with the code{l.type === 'H2H' ? ', unless the head-to-head schedule has been drawn' : ''}.</p>
          <ErrorBox error={leave.error} />
          <button className="btn w-full bg-clay text-white hover:bg-clay-600" disabled={leave.isPending} onClick={() => leave.mutate(l.id, { onSuccess: () => nav('/leagues') })}>
            Leave league
          </button>
        </div>
      </Modal>
    </div>
  );
}

function LeagueAdmin({ open, onClose, league, rows, myTeamId }: { open: boolean; onClose: () => void; league: League; rows: StandingsRow[]; myTeamId: string | null }) {
  const { rename, removeTeam } = useLeagueMutations();
  const [name, setName] = useState(league.name);
  const [removing, setRemoving] = useState<StandingsRow | null>(null);
  return (
    <Modal open={open} onClose={onClose} title="League admin">
      <div className="space-y-5">
        <div className="space-y-2">
          <Field label="League name">
            <input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </Field>
          <ErrorBox error={rename.error} />
          <button className="btn-primary w-full" disabled={name.trim().length < 3 || name.trim() === league.name || rename.isPending} onClick={() => rename.mutate({ id: league.id, name: name.trim() })}>
            {rename.isSuccess && name.trim() === league.name ? 'Saved' : 'Save name'}
          </button>
        </div>
        {league.type === 'CLASSIC' && rows.length > 1 && (
          <div>
            <div className="label">Teams</div>
            <ul className="max-h-64 divide-y divide-ink/5 overflow-y-auto">
              {rows
                .filter((r) => r.teamId !== myTeamId)
                .map((r) => (
                  <li key={r.teamId} className="flex items-center gap-2 py-2 text-sm">
                    <span className="flex-1 truncate">
                      <b>{r.teamName}</b> <span className="text-ink/50">{r.manager.displayName}</span>
                    </span>
                    <button className="text-xs font-semibold text-clay hover:underline" onClick={() => setRemoving(r)}>
                      Remove
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        )}
        {removing && (
          <div className="space-y-2 rounded-xl bg-clay-50 p-3 text-sm">
            <p>
              Remove <b>{removing.teamName}</b> from {league.name}?
            </p>
            <ErrorBox error={removeTeam.error} />
            <div className="flex gap-2">
              <button className="btn flex-1 bg-clay text-white" disabled={removeTeam.isPending} onClick={() => removeTeam.mutate({ id: league.id, teamId: removing.teamId }, { onSuccess: () => setRemoving(null) })}>
                Remove
              </button>
              <button className="btn-ghost flex-1" onClick={() => setRemoving(null)}>
                Keep
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function ClassicTable({ s, myTeamId }: { s: Standings; myTeamId: string | null }) {
  const rows = s.rows as StandingsRow[];
  const mine = rows.find((r) => r.teamId === myTeamId);
  return (
    <div className="space-y-3">
      {mine && (
        <div className="grid grid-cols-3 gap-2 sm:max-w-lg">
          <MiniStat label="Your rank" value={<span className="inline-flex items-center gap-1.5"><RankMove rank={mine.rank} lastRank={mine.lastRank} />{mine.rank}</span>} />
          <MiniStat label={`GW${s.gameweek?.number ?? ''} points`} value={mine.gameweekPoints} />
          <MiniStat label="Total" value={mine.totalPoints} />
        </div>
      )}
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th className="w-20">Rank</th>
              <th>Team &amp; manager</th>
              <th className="text-right">GW{s.gameweek?.number}</th>
              <th className="text-right">Total</th>
              <th className="hidden text-right sm:table-cell">Confirmed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.teamId} className={clsx('hover:bg-ink/[0.03]', r.teamId === myTeamId && 'bg-gold-50 hover:bg-gold-50')}>
                <td>
                  <span className="flex items-center gap-2 font-display font-bold tabular-nums">
                    <RankMove rank={r.rank} lastRank={r.lastRank} />
                    {r.rank}
                  </span>
                </td>
                <td>
                  <Link to={`/teams/${r.teamId}`} className="flex items-center gap-2">
                    <Avatar name={r.manager.displayName} color={r.manager.avatarColor} url={r.manager.avatarUrl} size={28} />
                    <span>
                      <span className="block font-semibold">{r.teamName}{r.teamId === myTeamId && <span className="ml-1.5 chip bg-gold text-ink">You</span>}</span>
                      <span className="block text-xs text-ink/50">{r.manager.displayName}</span>
                    </span>
                  </Link>
                </td>
                <td className="text-right tabular-nums">{r.gameweekPoints}</td>
                <td className="text-right font-display font-bold tabular-nums">{r.totalPoints}</td>
                <td className="hidden text-right tabular-nums text-pitch sm:table-cell">{r.confirmedTotal}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-4 text-center text-sm text-ink/50">No teams yet: invite your friends.</p>}
        {s.total > rows.length && <p className="p-3 text-center text-xs text-ink/50">Showing top {rows.length} of {s.total}</p>}
        <p className="border-t border-ink/5 px-3 py-2 text-[11px] text-ink/40">Arrows show the change since before this gameweek. Points are live; Confirmed counts only analyst-verified events.</p>
      </div>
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

function H2HView({ h }: { h: H2HData }) {
  const gws = [...new Set(h.matches.map((m) => m.gameweekNumber))];
  const firstOpen = h.matches.find((m) => !m.finished)?.gameweekNumber ?? gws[gws.length - 1];
  const [gw, setGw] = useState<number>(firstOpen ?? 1);
  const name = (id: string | null) => (id ? h.teams[id]?.name ?? '?' : 'League average');
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Team</th>
              <th className="text-right">P</th>
              <th className="text-right">W</th>
              <th className="text-right">D</th>
              <th className="text-right">L</th>
              <th className="text-right">Score</th>
              <th className="text-right">Pts</th>
            </tr>
          </thead>
          <tbody>
            {h.table.map((r, i) => (
              <tr key={r.teamId}>
                <td className="font-bold">{i + 1}</td>
                <td>
                  <Link to={`/teams/${r.teamId}`} className="font-semibold hover:text-pitch">
                    {name(r.teamId)}
                  </Link>
                </td>
                <td className="text-right">{r.played}</td>
                <td className="text-right">{r.won}</td>
                <td className="text-right">{r.drawn}</td>
                <td className="text-right">{r.lost}</td>
                <td className="text-right">{r.pointsFor}</td>
                <td className="text-right font-display font-bold">{r.leaguePoints}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!h.matches.length && <p className="p-4 text-center text-sm text-ink/50">The schedule is drawn when the league's first gameweek starts.</p>}
      </div>
      {gws.length > 0 && (
        <div className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display font-bold">Matches</h3>
            <select className="input w-auto" value={gw} onChange={(e) => setGw(Number(e.target.value))} aria-label="Gameweek">
              {gws.map((g) => (
                <option key={g} value={g}>
                  Gameweek {g}
                </option>
              ))}
            </select>
          </div>
          {h.matches
            .filter((m) => m.gameweekNumber === gw)
            .map((m) => (
              <div key={m.id} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-ink/5 py-2 text-sm">
                <span className="truncate text-right font-semibold">{name(m.teamAId)}</span>
                <span className={clsx('rounded-lg px-2 py-0.5 font-display font-bold tabular-nums', m.live ? 'bg-clay text-white' : m.finished ? 'bg-ink text-white' : 'bg-ink/5')}>
                  {m.finished || m.live ? `${m.scoreA} - ${m.scoreB}` : 'v'}
                </span>
                <span className="truncate font-semibold">{name(m.teamBId)}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

export function CupPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ['leagues', 'cup', id],
    queryFn: () =>
      api<{ cup: { name: string; status: string; method: string; startGameweek: number; winnerTeamId: string | null; league: { name: string } | null }; teams: Record<string, { name: string; user: { displayName: string } }>; fixtures: { id: string; round: number; roundName: string; gameweekNumber: number; teamAId: string | null; teamBId: string | null; seedA: number | null; seedB: number | null; liveA: number | null; liveB: number | null; winnerId: string | null; gameweekStatus: string }[] }>(`/leagues/cups/${id}`),
  });
  const [round, setRound] = useState<string>('1');
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  const rounds = [...new Set(data.fixtures.map((f) => f.round))];
  const name = (t: string | null) => (t ? data.teams[t]?.name ?? '?' : 'Bye');
  return (
    <div>
      <PageHeader title={data.cup.name} subtitle={`${data.cup.method === 'SEEDED' ? 'Seeded' : 'Random'} draw · ${data.cup.league?.name ?? 'Overall'} · starts GW${data.cup.startGameweek}`} />
      {data.cup.winnerTeamId && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl bg-gold p-4 font-display text-lg font-bold text-ink">
          <Trophy /> Winner: {name(data.cup.winnerTeamId)}
        </div>
      )}
      <div className="mb-4">
        <Tabs value={round} onChange={setRound} options={rounds.map((r) => ({ value: String(r), label: data.fixtures.find((f) => f.round === r)!.roundName }))} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {data.fixtures
          .filter((f) => String(f.round) === round)
          .map((f) => (
            <div key={f.id} className="card p-3">
              <div className="mb-1 text-xs text-ink/50">Gameweek {f.gameweekNumber} · {f.gameweekStatus.toLowerCase()}</div>
              {[
                [f.teamAId, f.seedA, f.liveA],
                [f.teamBId, f.seedB, f.liveB],
              ].map(([t, seed, score], i) => (
                <div key={i} className={clsx('flex items-center justify-between py-1', f.winnerId && f.winnerId === t && 'font-bold text-pitch', f.winnerId && f.winnerId !== t && 'text-ink/40')}>
                  <span>
                    <span className="mr-2 text-xs text-ink/40">{seed ?? ''}</span>
                    {name(t as string | null)}
                  </span>
                  <span className="font-display tabular-nums">{score ?? '-'}</span>
                </div>
              ))}
            </div>
          ))}
      </div>
    </div>
  );
}
