import { DIFFICULTY_COLORS, deadlineChecklist, playerShortName, useAuth, useFantasyHub, useMyLeagues, useMyTeam, useNewsFeed, useOverall, useSetPieces, useVideoFeed, type FantasyHub, type HubPlayer } from '@kiwanja/client';
import clsx from 'clsx';
import { AlertTriangle, Bell, CalendarDays, Gift, GitCompareArrows, HelpCircle, PlayCircle, Target, ArrowDownRight, ArrowLeftRight, ArrowRight, ArrowUpRight, BookOpen, CheckCircle2, Crown, Info, LineChart, Shirt, Star, Tag, Trophy, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar, ClubCrest, LogoMark } from '../../components/brand';
import { CardStrip, HubEmpty, HubSection, StatsProviderBadge, VideoCard } from '../../components/newsHub';
import { PrizesList, SetPieceCard } from './FantasyExtras';
import { Pitch, type PitchSlot } from '../../components/Pitch';
import { Countdown, Loading, Tabs } from '../../components/ui';
import { useMeta } from '../../hooks/data';
import { dateTime, price } from '../../lib/format';

const LINKS = [
  { to: '/my-team', label: 'Pick team', icon: Shirt },
  { to: '/transfers', label: 'Transfers', icon: ArrowLeftRight },
  { to: '/leagues', label: 'Leagues', icon: Trophy },
  { to: '/fixtures', label: 'Fixtures', icon: CalendarDays },
  { to: '/players', label: 'Prices', icon: Tag },
  { to: '/compare', label: 'Compare', icon: GitCompareArrows },
  { to: '/stats', label: 'Player stats', icon: LineChart },
  { to: '/set-pieces', label: 'Set pieces', icon: Target },
  { to: '/prizes', label: 'Prizes', icon: Gift },
  { to: '/notifications', label: 'Alerts', icon: Bell },
  { to: '/rules', label: 'Help & rules', icon: BookOpen },
];

/**
 * The Fantasy tab, top to bottom: your gameweek card, the deadline checklist, shortcuts,
 * the Team of the Week, the gameweek in numbers, popular picks, transfer trends, price changes,
 * the fixture difficulty ticker, your leagues and fantasy news.
 */
export function FantasyHomePage() {
  const { user } = useAuth();
  const { data: meta } = useMeta();
  const hub = useFantasyHub();
  const mine = useMyTeam(!!user);
  const fantasyNews = useNewsFeed('Fantasy Tips', 6);
  const latest = useNewsFeed(undefined, 6);
  const h = hub.data;
  // Until the media team posts fantasy tips, show the latest league news so the section is never empty.
  const ownTips = fantasyNews.data?.pages[0]?.items ?? [];
  const tips = ownTips.length ? ownTips : (latest.data?.pages[0]?.items ?? []);
  const tasks = deadlineChecklist(mine.data);

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LogoMark className="h-9 w-9" />
          <div className="leading-none">
            <h1 className="font-display text-2xl font-extrabold">Fantasy</h1>
            <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-ink/45">UPL Fantasy · {meta?.season.name}</div>
          </div>
        </div>
        <StatsProviderBadge />
      </div>

      <GameweekCard hub={h} />

      {tasks.length > 0 && mine.data?.nextGameweek && (
        <HubSection title={`Before the ${mine.data.nextGameweek.name} deadline`} kicker="Your checklist">
          <div className="card divide-y divide-ink/5">
            {tasks.map((t) => {
              const Icon = t.tone === 'ok' ? CheckCircle2 : t.tone === 'warn' ? AlertTriangle : Info;
              const body = (
                <>
                  <Icon className={clsx('h-5 w-5 shrink-0', t.tone === 'ok' ? 'text-win' : t.tone === 'warn' ? 'text-gold' : 'text-pitch')} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{t.title}</span>
                    <span className="block truncate text-xs text-ink/55">{t.detail}</span>
                  </span>
                  {t.action && <ArrowRight className="h-4 w-4 text-ink/30" />}
                </>
              );
              return t.action ? (
                <Link key={t.key} to={t.action === 'pick' ? '/my-team' : '/transfers'} className="flex items-center gap-3 px-4 py-3 hover:bg-ink/[0.03]">
                  {body}
                </Link>
              ) : (
                <div key={t.key} className="flex items-center gap-3 px-4 py-3">
                  {body}
                </div>
              );
            })}
          </div>
        </HubSection>
      )}

      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-5 sm:px-0">
        {LINKS.map((l) => (
          <Link key={l.to} to={l.to} className="card flex shrink-0 flex-col items-center gap-1.5 px-4 py-3 text-center transition hover:ring-pitch/40 sm:px-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-pitch-50 text-pitch">
              <l.icon className="h-5 w-5" />
            </span>
            <span className="whitespace-nowrap text-xs font-bold">{l.label}</span>
          </Link>
        ))}
      </div>

      {hub.isLoading ? (
        <Loading />
      ) : h ? (
        <>
          <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
            <TeamOfTheWeek hub={h} />
            <div className="space-y-6">
              <GameweekNumbers hub={h} />
              <PopularPicks hub={h} />
            </div>
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <TransferTrends hub={h} />
            <PriceChanges hub={h} />
          </div>
          <FixtureTicker hub={h} />
        </>
      ) : null}

      <SetPiecesPreview />

      <LeaguesSnapshot />

      <HubSection title={ownTips.length ? 'Fantasy tips and news' : 'Latest news'} kicker="Scout report" to="/news">
        {tips.length ? <CardStrip items={tips} /> : <HubEmpty>Captain picks, injury news and team reveals. Post them in Data Ops under "Fantasy Tips".</HubEmpty>}
      </HubSection>

      <MustSeeMoments />

      <HubSection title="UPL Fantasy prizes" kicker="Play to win" to="/prizes" action="All prizes">
        <PrizesList compact />
      </HubSection>

      <HubSection title="Help and rules" kicker="Need a hand?">
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { to: '/rules', icon: BookOpen, title: 'How to play', text: 'Squad, budget, captains and chips.' },
            { to: '/rules#scoring', icon: LineChart, title: 'How points are scored', text: 'Every action and what it is worth.' },
            { to: '/rules#transfers', icon: ArrowLeftRight, title: 'Transfers and deadlines', text: 'Free transfers, extra transfers and when teams lock.' },
            { to: '/data', icon: HelpCircle, title: 'Where our data comes from', text: 'How analysts at every stadium log each match.' },
          ].map((l) => (
            <Link key={l.title} to={l.to} className="card flex items-center gap-3 p-3 hover:ring-pitch/40">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-50 text-pitch">
                <l.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">{l.title}</span>
                <span className="block truncate text-xs text-ink/55">{l.text}</span>
              </span>
              <ArrowRight className="h-4 w-4 text-ink/30" />
            </Link>
          ))}
        </div>
      </HubSection>
    </div>
  );
}

/** The big card at the top: your gameweek score, or the invitation to play, with the next deadline. */
function GameweekCard({ hub }: { hub: FantasyHub | undefined }) {
  const { user } = useAuth();
  const mine = useMyTeam(!!user);
  const d = mine.data;
  const next = hub?.nextGameweek ?? d?.nextGameweek;
  const gw = hub?.gameweek;
  const net = d?.live?.score?.net;
  const deadline = next && (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink/35 px-4 py-3 ring-1 ring-white/15 backdrop-blur">
      <div className="min-w-0">
        <div className="whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-gold">{next.name} deadline</div>
        <div className="truncate text-xs text-white/70">{dateTime(next.deadlineAt)}</div>
      </div>
      <div className="shrink-0 whitespace-nowrap font-display text-lg font-extrabold tabular-nums sm:text-2xl">
        <Countdown to={next.deadlineAt} />
      </div>
    </div>
  );

  if (!d?.team)
    return (
      <section className="league-bg relative overflow-hidden rounded-3xl p-5 text-white shadow-card md:p-8">
        <div className="relative z-10 grid gap-5 md:grid-cols-[1.3fr_1fr] md:items-end">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-gold">My Team</div>
            <h2 className="mt-2 font-display text-3xl font-extrabold leading-tight md:text-4xl">
              Pick 15 UPL players.
              <br />
              Score from every match.
            </h2>
            <p className="mt-2 max-w-md text-sm text-white/75">
              Every goal, assist and clean sheet is logged at the stadium by our analysts and scored in seconds.
              {hub?.teams ? ` ${hub.teams} managers are already playing.` : ''}
            </p>
            <Link to={user ? '/create-team' : '/register'} className="btn-gold mt-4">
              {user ? 'Pick your squad' : 'Create your team'} <ArrowRight className="h-4 w-4" />
            </Link>
            {!user && (
              <Link to="/login" className="ml-3 text-sm font-semibold text-white/80 underline">
                Sign in
              </Link>
            )}
          </div>
          {deadline}
        </div>
      </section>
    );

  return (
    <section className="league-bg relative overflow-hidden rounded-3xl p-5 text-white shadow-card md:p-7">
      <div className="relative z-10 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-[0.2em] text-gold">My Team</div>
            <h2 className="truncate font-display text-2xl font-extrabold">{d.team.name}</h2>
            <div className="text-xs text-white/60">{user?.displayName}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/60">{gw?.name ?? 'Gameweek'}</div>
            <div className="font-display text-5xl font-extrabold leading-none tabular-nums">{net ?? '-'}</div>
            <div className="text-xs font-semibold text-white/60">{gw?.status === 'LIVE' ? 'Live points' : 'Points'}</div>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            ['Average', gw?.average ?? '-'],
            ['Highest', gw?.highest ?? '-'],
            ['Total', d.team.totalPoints],
            ['Rank', d.rank ? `#${d.rank}` : '-'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-white/10 py-2">
              <div className="font-display text-lg font-extrabold tabular-nums">{value}</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">{label}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link to="/my-team" className="btn-gold">
            <Shirt className="h-4 w-4" /> Pick team
          </Link>
          <Link to="/transfers" className="btn bg-white/15 text-white hover:bg-white/25">
            <ArrowLeftRight className="h-4 w-4" /> Transfers
          </Link>
        </div>
        {deadline}
      </div>
    </section>
  );
}

const lastName = (p: HubPlayer) => playerShortName(p);

/** The best eleven of the latest gameweek on a pitch, with the gameweek's star player. */
function TeamOfTheWeek({ hub }: { hub: FantasyHub }) {
  const navigate = useNavigate();
  const t = hub.teamOfTheWeek;
  const starters: PitchSlot[] =
    t?.players.map(({ player, points }) => ({
      key: player.id,
      position: player.position,
      name: lastName(player),
      club: player.club,
      caption: `${points} pts`,
      badge: hub.star?.player.id === player.id ? 'C' : null,
    })) ?? [];
  return (
    <HubSection title="Team of the Week" kicker={t ? `${hub.gameweek?.name} · ${t.formation} · ${t.total} pts` : hub.gameweek?.name}>
      {t ? (
        <div className="space-y-3">
          <Pitch starters={starters} onSelect={(id) => navigate(`/players/${id}`)} />
          {hub.star && (
            <Link to={`/players/${hub.star.player.id}`} className="card flex items-center gap-3 p-3 hover:ring-pitch/40">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold/15 text-gold">
                <Star className="h-6 w-6 fill-gold" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-ink/45">Star of the week</span>
                <span className="block truncate font-display font-extrabold">
                  {hub.star.player.firstName} {hub.star.player.lastName}
                </span>
                <span className="block text-xs text-ink/55">{hub.star.player.club.name}</span>
              </span>
              <span className="text-right">
                <span className="block font-display text-2xl font-extrabold tabular-nums">{hub.star.points}</span>
                <span className="text-[11px] font-semibold text-ink/45">points</span>
              </span>
            </Link>
          )}
        </div>
      ) : (
        <HubEmpty>The Team of the Week appears once the first fantasy gameweek has points.</HubEmpty>
      )}
    </HubSection>
  );
}

function GameweekNumbers({ hub }: { hub: FantasyHub }) {
  const gw = hub.gameweek;
  const cap = hub.mostCaptained[0];
  const cells: { label: string; value: ReactNode; hint?: string }[] = [
    { label: 'Average points', value: gw?.average ?? '-' },
    { label: 'Highest points', value: gw?.highest ?? '-' },
    { label: 'Managers', value: hub.teams.toLocaleString() },
    { label: 'Most captained', value: cap ? lastName(cap.player) : '-', hint: cap ? `${cap.pct}% of teams` : undefined },
  ];
  return (
    <HubSection title="The gameweek in numbers" kicker={gw ? `${gw.name}${gw.status === 'LIVE' ? ' · live' : ''}` : undefined}>
      <div className="grid grid-cols-2 gap-3">
        {cells.map((c) => (
          <div key={c.label} className="card p-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink/45">{c.label}</div>
            <div className="mt-1 truncate font-display text-2xl font-extrabold tabular-nums">{c.value}</div>
            {c.hint && <div className="text-xs text-ink/50">{c.hint}</div>}
          </div>
        ))}
      </div>
    </HubSection>
  );
}

function PlayerLine({ p, right, rank }: { p: HubPlayer; right: ReactNode; rank?: number }) {
  return (
    <Link to={`/players/${p.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-ink/[0.04]">
      {rank != null && <span className="w-4 text-center text-xs font-bold text-ink/40">{rank}</span>}
      <ClubCrest club={p.club} size={28} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">
          {p.firstName} {p.lastName}
        </span>
        <span className="block text-xs text-ink/50">
          {p.club.shortName} · {p.position} · {price(p.price)}
        </span>
      </span>
      <span className="shrink-0 text-right">{right}</span>
    </Link>
  );
}

function PopularPicks({ hub }: { hub: FantasyHub }) {
  const [tab, setTab] = useState<'selected' | 'captained'>('selected');
  const list = tab === 'selected' ? hub.mostSelected : hub.mostCaptained;
  return (
    <HubSection title="Popular picks" kicker="What managers are doing">
      <div className="card p-3">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'selected', label: 'Most selected' },
            { value: 'captained', label: 'Captains' },
          ]}
        />
        <div className="mt-2">
          {list.slice(0, 5).map((r, i) => (
            <PlayerLine key={r.player.id} p={r.player} rank={i + 1} right={<span className="font-display font-extrabold tabular-nums">{r.pct}%</span>} />
          ))}
          {!list.length && <div className="px-2 py-4 text-center text-sm text-ink/50">No picks yet.</div>}
        </div>
      </div>
    </HubSection>
  );
}

function TransferTrends({ hub }: { hub: FantasyHub }) {
  const col = (title: string, icon: ReactNode, rows: FantasyHub['transfersIn'], tone: string) => (
    <div>
      <div className={clsx('mb-1 flex items-center gap-1.5 px-2 text-xs font-bold uppercase tracking-wider', tone)}>
        {icon} {title}
      </div>
      {rows.slice(0, 5).map((r) => (
        <PlayerLine key={r.player.id} p={r.player} right={<span className={clsx('font-display font-extrabold tabular-nums', tone)}>{r.count}</span>} />
      ))}
      {!rows.length && <div className="px-2 py-3 text-sm text-ink/45">None yet.</div>}
    </div>
  );
  return (
    <HubSection title="Transfer trends" kicker={hub.transfersGameweek ? `Moves for ${hub.transfersGameweek.name}` : undefined} to="/transfers" action="Make transfers">
      <div className="card grid gap-2 p-3 sm:grid-cols-2">
        {col('Most bought', <ArrowUpRight className="h-4 w-4" />, hub.transfersIn, 'text-win')}
        {col('Most sold', <ArrowDownRight className="h-4 w-4" />, hub.transfersOut, 'text-clay')}
      </div>
    </HubSection>
  );
}

function PriceChanges({ hub }: { hub: FantasyHub }) {
  const [tab, setTab] = useState<'up' | 'down'>('up');
  const rows = tab === 'up' ? hub.risers : hub.fallers;
  return (
    <HubSection title="Price changes" kicker="At the last deadline" to="/players" action="All prices">
      <div className="card p-3">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'up', label: `Risers (${hub.risers.length})` },
            { value: 'down', label: `Fallers (${hub.fallers.length})` },
          ]}
        />
        <div className="mt-2">
          {rows.slice(0, 5).map((r) => (
            <PlayerLine
              key={r.player.id}
              p={{ ...r.player, price: r.newPrice }}
              right={
                <span className={clsx('flex items-center gap-1 text-sm font-extrabold', r.newPrice > r.oldPrice ? 'text-win' : 'text-clay')}>
                  {r.newPrice > r.oldPrice ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                  {price(Math.abs(r.newPrice - r.oldPrice))}
                </span>
              }
            />
          ))}
          {!rows.length && <div className="px-2 py-4 text-center text-sm text-ink/50">No price changes yet. Prices move with transfers at each deadline.</div>}
        </div>
      </div>
    </HubSection>
  );
}

/** Each club's next five matches, coloured by how hard the opponent is. Easiest run first. */
function FixtureTicker({ hub }: { hub: FantasyHub }) {
  if (!hub.ticker.length) return null;
  const cols = Math.max(...hub.ticker.map((t) => t.fixtures.length));
  return (
    <HubSection title="Fixture difficulty" kicker="Plan your transfers" to="/fixtures" action="All fixtures">
      <div className="card overflow-hidden">
        <div className="scrollbar-none overflow-x-auto">
          <table className="w-full min-w-[340px] table-fixed text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-ink/45">
                <th className="w-[84px] px-3 py-2 sm:w-[150px]">Club</th>
                {Array.from({ length: cols }, (_, i) => (
                  <th key={i} className="px-1 py-2 text-center">
                    {i === 0 ? 'Next' : `+${i}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hub.ticker.map((row) => (
                <tr key={row.club.id} className="border-t border-ink/5">
                  <td className="py-1.5 pl-3 pr-1">
                    <Link to={`/clubs/${row.club.id}`} className="flex items-center gap-2 font-bold hover:text-pitch">
                      <ClubCrest club={row.club} size={22} />
                      <span className="truncate">{row.club.shortName}</span>
                      <span className="hidden text-[11px] font-semibold text-ink/35 sm:inline">{row.position}</span>
                    </Link>
                  </td>
                  {Array.from({ length: cols }, (_, i) => {
                    const f = row.fixtures[i];
                    const c = f && DIFFICULTY_COLORS[f.difficulty];
                    return (
                      <td key={i} className="px-0.5 py-1">
                        {f && c ? (
                          <div className="rounded-md py-1 text-center leading-tight" style={{ background: c.bg, color: c.fg }} title={`${c.label}${f.gameweek ? ` · GW${f.gameweek}` : ''}`}>
                            <div className="text-[11px] font-extrabold sm:text-xs">{f.opponent?.shortName ?? '?'}</div>
                            <div className="text-[9px] font-bold opacity-80">{f.home ? 'HOME' : 'AWAY'}</div>
                          </div>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-ink/5 px-3 py-2 text-[11px] font-semibold text-ink/55">
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-sm" style={{ background: DIFFICULTY_COLORS[n].bg }} />
              {DIFFICULTY_COLORS[n].label}
            </span>
          ))}
          <span className="ml-auto">Based on the league table</span>
        </div>
      </div>
    </HubSection>
  );
}

/** Your leagues with your rank, or the overall top five when signed out. */
function LeaguesSnapshot() {
  const { user } = useAuth();
  const mineLeagues = useMyLeagues(!!user);
  const overall = useOverall(5);
  const leagues = mineLeagues.data?.leagues ?? [];
  if (user && leagues.length)
    return (
      <HubSection title="My leagues" kicker="Where you stand" to="/leagues" action="All leagues">
        <div className="card divide-y divide-ink/5">
          {leagues.slice(0, 5).map((l) => (
            <Link key={l.id} to={`/leagues/${l.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-ink/[0.03]">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pitch-50 text-pitch">{l.isSystem ? <Crown className="h-4 w-4" /> : <Users className="h-4 w-4" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{l.name}</span>
                <span className="text-xs text-ink/50">
                  {l.type === 'H2H' ? 'Head-to-head' : 'Classic'} · {l._count.members} teams
                </span>
              </span>
              <span className="font-display text-lg font-extrabold tabular-nums">{l.myRank ? `#${l.myRank}` : '-'}</span>
            </Link>
          ))}
        </div>
      </HubSection>
    );
  return (
    <HubSection title="Overall leaders" kicker="UPL Fantasy" to="/leagues" action="Leagues">
      <div className="card p-2">
        {overall.data?.rows.map((r) => (
          <Link key={r.teamId} to={`/teams/${r.teamId}`} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-ink/5">
            <span className="w-6 text-center font-display font-bold text-ink/50">{r.rank}</span>
            <Avatar name={r.manager.displayName} color={r.manager.avatarColor} url={r.manager.avatarUrl} size={30} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{r.teamName}</span>
              <span className="block truncate text-xs text-ink/50">{r.manager.displayName}</span>
            </span>
            <span className="font-display font-bold tabular-nums">{r.totalPoints}</span>
          </Link>
        ))}
        {!overall.data?.rows.length && <HubEmpty>No teams yet.</HubEmpty>}
      </div>
    </HubSection>
  );
}

/** Clubs whose takers are confirmed, first. */
function SetPiecesPreview() {
  const { data } = useSetPieces();
  const known = (data?.clubs ?? []).filter((c) => c.penalties.length || c.freeKicks.length || c.corners.length);
  return (
    <HubSection title="Set-piece takers" kicker="Penalties, free kicks, corners" to="/set-pieces" action="All clubs">
      {known.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {known.slice(0, 3).map((c) => (
            <SetPieceCard key={c.club.id} row={c} />
          ))}
        </div>
      ) : (
        <HubEmpty>Our analysts confirm each club's penalty, free-kick and corner takers from the matches they cover. Set them in Data Ops under Fantasy.</HubEmpty>
      )}
    </HubSection>
  );
}

/** The best moments of the week: "Matchweek Moments" posts, or the latest highlight videos. */
function MustSeeMoments() {
  const moments = useNewsFeed('Matchweek Moments', 6);
  const videos = useVideoFeed(6);
  const own = moments.data?.pages[0]?.items ?? [];
  const vids = videos.data?.items ?? [];
  return (
    <HubSection title="Must-see moments" kicker="Goals, saves and big points" to="/news">
      {own.length ? (
        <CardStrip items={own} />
      ) : vids.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {vids.slice(0, 3).map((a) => (
            <VideoCard key={a.id} a={a} />
          ))}
        </div>
      ) : (
        <HubEmpty>
          <PlayCircle className="mx-auto mb-1 h-6 w-6" />
          The week's best goals, saves and celebrations. Post them in Data Ops under "Matchweek Moments".
        </HubEmpty>
      )}
    </HubSection>
  );
}
