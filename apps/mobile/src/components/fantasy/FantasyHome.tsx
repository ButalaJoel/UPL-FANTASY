import {
  colors,
  dateTime,
  deadlineChecklist,
  DIFFICULTY_COLORS,
  playerShortName,
  price,
  useAuth,
  useFantasyHub,
  useMeta,
  useMyLeagues,
  useMyTeam,
  useNewsFeed,
  useOverall,
  useSetPieces,
  useVideoFeed,
  type FantasyHub,
  type HubPlayer,
} from '@kiwanja/client';
import { router } from 'expo-router';
import type React from 'react';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, ClubCrest, LogoMark } from '@/components/brand';
import { Countdown } from '@/components/Countdown';
import { PrizesList, SetPieceCard } from '@/components/fantasy/FantasyExtras';
import { CardStrip, HubEmpty, HubSection, StatsProviderBadge, VideoCard } from '@/components/NewsHub';
import { Pitch, type PitchSlot } from '@/components/Pitch';
import { Card, Ionicons, Loading, Screen, Segmented, type IconName } from '@/components/ui';

/**
 * The Fantasy tab's home, top to bottom: league logo and Nova Stats, your gameweek card,
 * the deadline checklist, shortcuts, the Team of the Week, the gameweek in numbers, popular picks,
 * transfer trends, price changes, fixture difficulty, your leagues and fantasy news.
 * Mirrors apps/web/src/pages/public/FantasyHome.tsx.
 */
export function FantasyHome({ seg, onTeam, onLeagues }: { seg: React.ReactNode; onTeam: () => void; onLeagues: () => void }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const meta = useMeta();
  const hub = useFantasyHub();
  const mine = useMyTeam(!!user);
  const fantasyNews = useNewsFeed('Fantasy Tips', 6);
  const latest = useNewsFeed(undefined, 6);
  const h = hub.data;
  const ownTips = fantasyNews.data?.pages[0]?.items ?? [];
  const tips = ownTips.length ? ownTips : (latest.data?.pages[0]?.items ?? []);
  const tasks = deadlineChecklist(mine.data);
  const refresh = () => {
    meta.refetch();
    hub.refetch();
    if (user) mine.refetch();
  };
  const shortcuts: { icon: IconName; label: string; onPress: () => void }[] = [
    { icon: 'shirt-outline', label: 'Pick team', onPress: user ? onTeam : () => router.push('/login') },
    { icon: 'swap-horizontal', label: 'Transfers', onPress: () => router.push(user ? '/transfers' : '/login') },
    { icon: 'trophy-outline', label: 'Leagues', onPress: onLeagues },
    { icon: 'calendar-outline', label: 'Fixtures', onPress: () => router.push('/fixtures') },
    { icon: 'pricetags-outline', label: 'Prices', onPress: () => router.push('/players') },
    { icon: 'git-compare-outline', label: 'Compare', onPress: () => router.push('/compare') },
    { icon: 'stats-chart-outline', label: 'Stats', onPress: () => router.push({ pathname: '/fixtures', params: { view: 'stats' } }) },
    { icon: 'locate-outline', label: 'Set pieces', onPress: () => router.push('/set-pieces') },
    { icon: 'gift-outline', label: 'Prizes', onPress: () => router.push('/prizes') },
    { icon: 'notifications-outline', label: 'Alerts', onPress: () => router.push(user ? '/notifications' : '/login') },
    { icon: 'time-outline', label: 'History', onPress: () => router.push(user ? '/history' : '/login') },
    { icon: 'help-circle-outline', label: 'Help', onPress: () => router.push('/rules') },
  ];

  return (
    <Screen padded={false} onRefresh={refresh} refreshing={hub.isRefetching}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LogoMark size={44} />
          <View>
            <Text style={styles.headerTitle}>Fantasy</Text>
            <Text style={styles.headerSub}>UPL Fantasy · {meta.data?.season.name}</Text>
          </View>
        </View>
        <StatsProviderBadge />
      </View>

      <View style={styles.body}>
        {seg}
        <GameweekCard hub={h} onTeam={onTeam} />

        {tasks.length > 0 && mine.data?.nextGameweek && (
          <HubSection title={`Before the ${mine.data.nextGameweek.name} deadline`} kicker="Your checklist">
            <Card style={{ padding: 0, gap: 0 }}>
              {tasks.map((t, i) => (
                <Pressable
                  key={t.key}
                  disabled={!t.action}
                  onPress={() => (t.action === 'pick' ? onTeam() : router.push('/transfers'))}
                  style={({ pressed }) => [styles.task, i > 0 && styles.taskLine, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons
                    name={t.tone === 'ok' ? 'checkmark-circle' : t.tone === 'warn' ? 'warning' : 'information-circle'}
                    size={22}
                    color={t.tone === 'ok' ? colors.win : t.tone === 'warn' ? colors.gold : colors.pitch}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.taskTitle}>{t.title}</Text>
                    <Text style={styles.small} numberOfLines={1}>
                      {t.detail}
                    </Text>
                  </View>
                  {t.action ? <Ionicons name="chevron-forward" size={16} color={colors.muted} /> : null}
                </Pressable>
              ))}
            </Card>
          </HubSection>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} style={{ marginHorizontal: -16 }}>
          {shortcuts.map((s) => (
            <Pressable key={s.label} onPress={s.onPress} style={({ pressed }) => [styles.shortcut, pressed && { opacity: 0.7 }]}>
              <View style={styles.shortcutIcon}>
                <Ionicons name={s.icon} size={20} color={colors.pitch} />
              </View>
              <Text style={styles.shortcutLabel}>{s.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {hub.isLoading ? (
          <Loading />
        ) : h ? (
          <>
            <TeamOfTheWeek hub={h} />
            <GameweekNumbers hub={h} />
            <PopularPicks hub={h} />
            <TransferTrends hub={h} />
            <PriceChanges hub={h} />
            <FixtureTicker hub={h} />
          </>
        ) : null}

        <SetPiecesPreview />

        <LeaguesSnapshot onLeagues={onLeagues} />

        <HubSection title={ownTips.length ? 'Fantasy tips and news' : 'Latest news'} kicker="Scout report" action="See all" onAction={() => router.push('/')}>
          {tips.length ? <CardStrip items={tips} /> : <HubEmpty>Captain picks, injury news and team reveals appear here.</HubEmpty>}
        </HubSection>

        <MustSeeMoments />

        <HubSection title="UPL Fantasy prizes" kicker="Play to win" action="All prizes" onAction={() => router.push('/prizes')}>
          <PrizesList compact />
        </HubSection>

        <HubSection title="Help and rules" kicker="Need a hand?">
          <Card style={{ padding: 0, gap: 0 }}>
            {(
              [
                { icon: 'book-outline', title: 'How to play', text: 'Squad, budget, captains and chips.', go: () => router.push('/rules') },
                { icon: 'calculator-outline', title: 'How points are scored', text: 'Every action and what it is worth.', go: () => router.push({ pathname: '/rules', params: { section: 'scoring' } }) },
                { icon: 'swap-horizontal', title: 'Transfers and deadlines', text: 'Free transfers and when teams lock.', go: () => router.push({ pathname: '/rules', params: { section: 'transfers' } }) },
                { icon: 'analytics-outline', title: 'Where our data comes from', text: 'Analysts at every stadium.', go: () => router.push('/data') },
              ] as { icon: IconName; title: string; text: string; go: () => void }[]
            ).map((l, i) => (
              <Pressable key={l.title} onPress={l.go} style={({ pressed }) => [styles.task, i > 0 && styles.taskLine, pressed && { opacity: 0.7 }]}>
                <View style={styles.leagueIcon}>
                  <Ionicons name={l.icon} size={18} color={colors.pitch} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.taskTitle}>{l.title}</Text>
                  <Text style={styles.small}>{l.text}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </Pressable>
            ))}
          </Card>
        </HubSection>
      </View>
    </Screen>
  );
}

/** Your gameweek score, or the invitation to play, with the next deadline. */
function GameweekCard({ hub, onTeam }: { hub: FantasyHub | undefined; onTeam: () => void }) {
  const { user } = useAuth();
  const mine = useMyTeam(!!user);
  const d = mine.data;
  const next = hub?.nextGameweek ?? d?.nextGameweek;
  const gw = hub?.gameweek;
  const deadline = next ? (
    <View style={styles.deadline}>
      <View style={{ flex: 1 }}>
        <Text style={styles.deadlineLabel}>{next.name} deadline</Text>
        <Text style={styles.deadlineDate}>{dateTime(next.deadlineAt)}</Text>
      </View>
      <Countdown to={next.deadlineAt} style={styles.deadlineValue} />
    </View>
  ) : null;

  return (
    <View style={styles.hero}>
      <View style={styles.stripeA} />
      <View style={styles.stripeB} />
      {!d?.team ? (
        <>
          <Text style={styles.kicker}>My Team</Text>
          <Text style={styles.heroTitle}>Pick 15 UPL players.{'\n'}Score from every match.</Text>
          <Text style={styles.heroText}>
            Every goal, assist and clean sheet is logged at the stadium by our analysts and scored in seconds.
            {hub?.teams ? ` ${hub.teams} managers are already playing.` : ''}
          </Text>
          <Pressable onPress={() => router.push(user ? '/create-team' : '/register')} style={({ pressed }) => [styles.goldBtn, pressed && { opacity: 0.85 }]}>
            <Text style={styles.goldBtnText}>{user ? 'Pick your squad' : 'Create your team'}</Text>
            <Ionicons name="arrow-forward" size={18} color={colors.ink} />
          </Pressable>
          {!user ? (
            <Pressable onPress={() => router.push('/login')} hitSlop={8}>
              <Text style={styles.signIn}>Already playing? Sign in</Text>
            </Pressable>
          ) : null}
          {deadline}
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>My Team</Text>
              <Text style={styles.teamName} numberOfLines={1}>
                {d.team.name}
              </Text>
              <Text style={styles.heroSmall}>{user?.displayName}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.heroLabel}>{gw?.name ?? 'Gameweek'}</Text>
              <Text style={styles.bigPoints}>{d.live?.score?.net ?? '-'}</Text>
              <Text style={styles.heroSmall}>{gw?.status === 'LIVE' ? 'Live points' : 'Points'}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(
              [
                ['Average', gw?.average ?? '-'],
                ['Highest', gw?.highest ?? '-'],
                ['Total', d.team.totalPoints],
                ['Rank', d.rank ? `#${d.rank}` : '-'],
              ] as const
            ).map(([label, value]) => (
              <View key={label} style={styles.heroStat}>
                <Text style={styles.heroStatValue} numberOfLines={1} adjustsFontSizeToFit>
                  {value}
                </Text>
                <Text style={styles.heroStatLabel}>{label}</Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={onTeam} style={({ pressed }) => [styles.goldBtn, { flex: 1 }, pressed && { opacity: 0.85 }]}>
              <Ionicons name="shirt-outline" size={18} color={colors.ink} />
              <Text style={styles.goldBtnText}>Pick team</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/transfers')} style={({ pressed }) => [styles.ghostBtn, { flex: 1 }, pressed && { opacity: 0.85 }]}>
              <Ionicons name="swap-horizontal" size={18} color={colors.white} />
              <Text style={styles.ghostBtnText}>Transfers</Text>
            </Pressable>
          </View>
          {deadline}
        </>
      )}
    </View>
  );
}

function TeamOfTheWeek({ hub }: { hub: FantasyHub }) {
  const t = hub.teamOfTheWeek;
  const starters: PitchSlot[] =
    t?.players.map(({ player, points }) => ({
      key: player.id,
      position: player.position,
      name: playerShortName(player),
      club: player.club,
      caption: `${points} pts`,
      badge: hub.star?.player.id === player.id ? 'C' : null,
    })) ?? [];
  return (
    <HubSection title="Team of the Week" kicker={t ? `${hub.gameweek?.name} · ${t.formation} · ${t.total} pts` : hub.gameweek?.name}>
      {t ? (
        <>
          <Pitch starters={starters} onSelect={(id) => router.push(`/player/${id}`)} />
          {hub.star ? (
            <Card onPress={() => router.push(`/player/${hub.star!.player.id}`)} style={styles.star}>
              <View style={styles.starIcon}>
                <Ionicons name="star" size={22} color={colors.gold} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Star of the week</Text>
                <Text style={styles.starName} numberOfLines={1}>
                  {hub.star.player.firstName} {hub.star.player.lastName}
                </Text>
                <Text style={styles.small}>{hub.star.player.club.name}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.starPoints}>{hub.star.points}</Text>
                <Text style={styles.small}>points</Text>
              </View>
            </Card>
          ) : null}
        </>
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
    { label: 'Most captained', value: cap ? playerShortName(cap.player) : '-', hint: cap ? `${cap.pct}% of teams` : undefined },
  ];
  return (
    <HubSection title="The gameweek in numbers" kicker={gw ? `${gw.name}${gw.status === 'LIVE' ? ' · live' : ''}` : undefined}>
      <View style={styles.grid}>
        {cells.map((c) => (
          <View key={c.label} style={styles.cell}>
            <Text style={styles.label}>{c.label}</Text>
            <Text style={styles.cellValue} numberOfLines={1} adjustsFontSizeToFit>
              {c.value}
            </Text>
            {c.hint ? <Text style={styles.small}>{c.hint}</Text> : null}
          </View>
        ))}
      </View>
    </HubSection>
  );
}

function PlayerLine({ p, right, rank }: { p: HubPlayer; right: ReactNode; rank?: number }) {
  return (
    <Pressable onPress={() => router.push(`/player/${p.id}`)} style={({ pressed }) => [styles.line, pressed && { opacity: 0.7 }]}>
      {rank != null ? <Text style={styles.rank}>{rank}</Text> : null}
      <ClubCrest club={p.club} size={28} />
      <View style={{ flex: 1 }}>
        <Text style={styles.lineName} numberOfLines={1}>
          {p.firstName} {p.lastName}
        </Text>
        <Text style={styles.small}>
          {p.club.shortName} · {p.position} · {price(p.price)}
        </Text>
      </View>
      {right}
    </Pressable>
  );
}

function PopularPicks({ hub }: { hub: FantasyHub }) {
  const [tab, setTab] = useState<'selected' | 'captained'>('selected');
  const list = tab === 'selected' ? hub.mostSelected : hub.mostCaptained;
  return (
    <HubSection title="Popular picks" kicker="What managers are doing">
      <Card style={{ gap: 4 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'selected', label: 'Most selected' },
            { value: 'captained', label: 'Captains' },
          ]}
        />
        {list.slice(0, 5).map((r, i) => (
          <PlayerLine key={r.player.id} p={r.player} rank={i + 1} right={<Text style={styles.value}>{r.pct}%</Text>} />
        ))}
        {!list.length ? <Text style={[styles.small, { textAlign: 'center', padding: 12 }]}>No picks yet.</Text> : null}
      </Card>
    </HubSection>
  );
}

function TransferTrends({ hub }: { hub: FantasyHub }) {
  const [tab, setTab] = useState<'in' | 'out'>('in');
  const rows = tab === 'in' ? hub.transfersIn : hub.transfersOut;
  const tone = tab === 'in' ? colors.win : colors.clay;
  return (
    <HubSection title="Transfer trends" kicker={hub.transfersGameweek ? `Moves for ${hub.transfersGameweek.name}` : undefined} action="Make transfers" onAction={() => router.push('/transfers')}>
      <Card style={{ gap: 4 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'in', label: 'Most bought' },
            { value: 'out', label: 'Most sold' },
          ]}
        />
        {rows.slice(0, 5).map((r) => (
          <PlayerLine
            key={r.player.id}
            p={r.player}
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <Ionicons name={tab === 'in' ? 'arrow-up' : 'arrow-down'} size={14} color={tone} />
                <Text style={[styles.value, { color: tone }]}>{r.count}</Text>
              </View>
            }
          />
        ))}
        {!rows.length ? <Text style={[styles.small, { textAlign: 'center', padding: 12 }]}>No transfers yet.</Text> : null}
      </Card>
    </HubSection>
  );
}

function PriceChanges({ hub }: { hub: FantasyHub }) {
  const [tab, setTab] = useState<'up' | 'down'>('up');
  const rows = tab === 'up' ? hub.risers : hub.fallers;
  return (
    <HubSection title="Price changes" kicker="At the last deadline" action="All prices" onAction={() => router.push('/players')}>
      <Card style={{ gap: 4 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'up', label: `Risers (${hub.risers.length})` },
            { value: 'down', label: `Fallers (${hub.fallers.length})` },
          ]}
        />
        {rows.slice(0, 5).map((r) => {
          const up = r.newPrice > r.oldPrice;
          return (
            <PlayerLine
              key={r.player.id}
              p={{ ...r.player, price: r.newPrice }}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <Ionicons name={up ? 'trending-up' : 'trending-down'} size={16} color={up ? colors.win : colors.clay} />
                  <Text style={[styles.value, { fontSize: 14, color: up ? colors.win : colors.clay }]}>{price(Math.abs(r.newPrice - r.oldPrice))}</Text>
                </View>
              }
            />
          );
        })}
        {!rows.length ? <Text style={[styles.small, { textAlign: 'center', padding: 12 }]}>No price changes yet. Prices move with transfers at each deadline.</Text> : null}
      </Card>
    </HubSection>
  );
}

/** Each club's next matches, coloured by how hard the opponent is. Easiest run first. */
function FixtureTicker({ hub }: { hub: FantasyHub }) {
  if (!hub.ticker.length) return null;
  const cols = Math.min(5, Math.max(...hub.ticker.map((t) => t.fixtures.length)));
  return (
    <HubSection title="Fixture difficulty" kicker="Plan your transfers" action="Fixtures" onAction={() => router.push('/fixtures')}>
      <Card style={{ padding: 10, gap: 4 }}>
        <View style={styles.tickerRow}>
          <Text style={[styles.label, styles.tickerClub]}>Club</Text>
          {Array.from({ length: cols }, (_, i) => (
            <Text key={i} style={[styles.label, styles.tickerCell, { textAlign: 'center' }]}>
              {i === 0 ? 'Next' : `+${i}`}
            </Text>
          ))}
        </View>
        {hub.ticker.map((row) => (
          <View key={row.club.id} style={styles.tickerRow}>
            <Pressable onPress={() => router.push(`/club/${row.club.id}`)} style={[styles.tickerClub, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
              <ClubCrest club={row.club} size={20} />
              <Text style={styles.tickerName}>{row.club.shortName}</Text>
            </Pressable>
            {Array.from({ length: cols }, (_, i) => {
              const f = row.fixtures[i];
              const c = f && DIFFICULTY_COLORS[f.difficulty];
              return (
                <View key={i} style={[styles.tickerCell, f && c ? { backgroundColor: c.bg, borderRadius: 6, paddingVertical: 4 } : null]}>
                  {f && c ? (
                    <>
                      <Text style={[styles.tickerOpp, { color: c.fg }]}>{f.opponent?.shortName ?? '?'}</Text>
                      <Text style={[styles.tickerHa, { color: c.fg }]}>{f.home ? 'HOME' : 'AWAY'}</Text>
                    </>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
        <View style={styles.legend}>
          {[1, 2, 3, 4, 5].map((n) => (
            <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: DIFFICULTY_COLORS[n].bg }} />
              <Text style={styles.legendText}>{DIFFICULTY_COLORS[n].label}</Text>
            </View>
          ))}
        </View>
      </Card>
    </HubSection>
  );
}

function LeaguesSnapshot({ onLeagues }: { onLeagues: () => void }) {
  const { user } = useAuth();
  const mineLeagues = useMyLeagues(!!user);
  const overall = useOverall(5);
  const leagues = mineLeagues.data?.leagues ?? [];
  if (user && leagues.length)
    return (
      <HubSection title="My leagues" kicker="Where you stand" action="All leagues" onAction={onLeagues}>
        <Card style={{ padding: 0, gap: 0 }}>
          {leagues.slice(0, 5).map((l, i) => (
            <Pressable key={l.id} onPress={() => router.push(`/league/${l.id}`)} style={({ pressed }) => [styles.task, i > 0 && styles.taskLine, pressed && { opacity: 0.7 }]}>
              <View style={styles.leagueIcon}>
                <Ionicons name={l.isSystem ? 'ribbon-outline' : 'people-outline'} size={18} color={colors.pitch} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.taskTitle} numberOfLines={1}>
                  {l.name}
                </Text>
                <Text style={styles.small}>
                  {l.type === 'H2H' ? 'Head-to-head' : 'Classic'} · {l._count.members} teams
                </Text>
              </View>
              <Text style={styles.value}>{l.myRank ? `#${l.myRank}` : '-'}</Text>
            </Pressable>
          ))}
        </Card>
      </HubSection>
    );
  return (
    <HubSection title="Overall leaders" kicker="UPL Fantasy" action="Leagues" onAction={onLeagues}>
      <Card style={{ gap: 2 }}>
        {overall.data?.rows.map((r) => (
          <Pressable key={r.teamId} onPress={() => router.push(`/team/${r.teamId}`)} style={styles.line}>
            <Text style={styles.rank}>{r.rank}</Text>
            <Avatar name={r.manager.displayName} color={r.manager.avatarColor} size={30} />
            <View style={{ flex: 1 }}>
              <Text style={styles.lineName} numberOfLines={1}>
                {r.teamName}
              </Text>
              <Text style={styles.small}>{r.manager.displayName}</Text>
            </View>
            <Text style={styles.value}>{r.totalPoints}</Text>
          </Pressable>
        ))}
      </Card>
    </HubSection>
  );
}

function SetPiecesPreview() {
  const { data } = useSetPieces();
  const known = (data?.clubs ?? []).filter((c) => c.penalties.length || c.freeKicks.length || c.corners.length);
  return (
    <HubSection title="Set-piece takers" kicker="Penalties, free kicks, corners" action="All clubs" onAction={() => router.push('/set-pieces')}>
      {known.length ? known.slice(0, 2).map((c) => <SetPieceCard key={c.club.id} row={c} />) : <HubEmpty>Our analysts confirm each club's penalty, free-kick and corner takers from the matches they cover.</HubEmpty>}
    </HubSection>
  );
}

/** The week's best moments: "Matchweek Moments" posts, or the latest highlight videos. */
function MustSeeMoments() {
  const moments = useNewsFeed('Matchweek Moments', 6);
  const videos = useVideoFeed(6);
  const own = moments.data?.pages[0]?.items ?? [];
  const vids = videos.data?.items ?? [];
  return (
    <HubSection title="Must-see moments" kicker="Goals, saves and big points" action="See all" onAction={() => router.push('/')}>
      {own.length ? (
        <CardStrip items={own} />
      ) : vids.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }} style={{ marginHorizontal: -16 }}>
          {vids.map((a) => (
            <VideoCard key={a.id} a={a} width={240} />
          ))}
        </ScrollView>
      ) : (
        <HubEmpty>The week's best goals, saves and celebrations appear here.</HubEmpty>
      )}
    </HubSection>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.ink, paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { color: colors.white, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  headerSub: { color: 'rgba(255,255,255,.6)', fontSize: 12, fontWeight: '600' },
  body: { padding: 16, gap: 24 },
  hero: { backgroundColor: colors.pitchDark, borderRadius: 24, padding: 18, gap: 12, overflow: 'hidden' },
  stripeA: { position: 'absolute', right: -30, top: -20, width: 22, height: 320, backgroundColor: colors.gold, opacity: 0.9, transform: [{ rotate: '25deg' }] },
  stripeB: { position: 'absolute', right: 0, top: -20, width: 10, height: 320, backgroundColor: colors.gold, opacity: 0.45, transform: [{ rotate: '25deg' }] },
  kicker: { color: colors.gold, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase' },
  heroTitle: { color: colors.white, fontSize: 26, fontWeight: '900', lineHeight: 31, letterSpacing: -0.4, marginRight: 30 },
  heroText: { color: 'rgba(255,255,255,.78)', fontSize: 14, lineHeight: 20, marginRight: 20 },
  heroSmall: { color: 'rgba(255,255,255,.62)', fontSize: 12 },
  heroLabel: { color: 'rgba(255,255,255,.62)', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  teamName: { color: colors.white, fontSize: 22, fontWeight: '900', letterSpacing: -0.3 },
  bigPoints: { color: colors.white, fontSize: 48, fontWeight: '900', lineHeight: 52, fontVariant: ['tabular-nums'] },
  heroStat: { flex: 1, backgroundColor: 'rgba(255,255,255,.1)', borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  heroStatValue: { color: colors.white, fontSize: 18, fontWeight: '900', fontVariant: ['tabular-nums'] },
  heroStatLabel: { color: 'rgba(255,255,255,.55)', fontSize: 9, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  goldBtn: { backgroundColor: colors.gold, borderRadius: 14, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  goldBtnText: { color: colors.ink, fontWeight: '800', fontSize: 15 },
  ghostBtn: { backgroundColor: 'rgba(255,255,255,.15)', borderRadius: 14, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ghostBtnText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  signIn: { color: 'rgba(255,255,255,.85)', fontWeight: '700', textAlign: 'center', textDecorationLine: 'underline' },
  deadline: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(10,31,60,.45)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,.14)' },
  deadlineLabel: { color: colors.gold, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  deadlineDate: { color: 'rgba(255,255,255,.7)', fontSize: 12 },
  deadlineValue: { color: colors.white, fontSize: 18, fontWeight: '900' },
  task: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  taskLine: { borderTopWidth: 1, borderTopColor: colors.line },
  taskTitle: { fontSize: 15, fontWeight: '800', color: colors.ink },
  small: { fontSize: 12, color: colors.muted },
  label: { fontSize: 10, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  shortcut: { width: 84, backgroundColor: colors.white, borderRadius: 16, paddingVertical: 12, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.line },
  shortcutIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.pitchLight, alignItems: 'center', justifyContent: 'center' },
  shortcutLabel: { fontSize: 12, fontWeight: '800', color: colors.ink },
  star: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  starIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
  starName: { fontSize: 17, fontWeight: '900', color: colors.ink },
  starPoints: { fontSize: 26, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: '48%', flexGrow: 1, backgroundColor: colors.white, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: colors.line },
  cellValue: { fontSize: 24, fontWeight: '900', color: colors.ink, marginTop: 4, fontVariant: ['tabular-nums'] },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 7 },
  rank: { width: 16, textAlign: 'center', fontWeight: '800', color: colors.muted, fontSize: 12 },
  lineName: { fontSize: 14, fontWeight: '800', color: colors.ink },
  value: { fontSize: 16, fontWeight: '900', color: colors.ink, fontVariant: ['tabular-nums'] },
  tickerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tickerClub: { width: 70 },
  tickerName: { fontSize: 13, fontWeight: '800', color: colors.ink },
  tickerCell: { flex: 1, alignItems: 'center' },
  tickerOpp: { fontSize: 11, fontWeight: '900' },
  tickerHa: { fontSize: 8, fontWeight: '800', opacity: 0.85 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 8, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.line },
  legendText: { fontSize: 10, fontWeight: '700', color: colors.muted },
  leagueIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.pitchLight, alignItems: 'center', justifyContent: 'center' },
  howTo: { backgroundColor: colors.pitchDark, borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, overflow: 'hidden' },
  howToTitle: { color: colors.white, fontSize: 17, fontWeight: '900' },
  howToText: { color: 'rgba(255,255,255,.75)', fontSize: 13, marginTop: 2 },
});
