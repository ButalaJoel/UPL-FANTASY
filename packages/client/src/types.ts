/** Response shapes of the API, shared by the web and mobile apps. */
import type { ClubAlertType, GameRules, LineupPick, MatchStatus, Permission, Position, Role, ScoringRule } from '@kiwanja/core';

import type { NewsSummary } from './news';

export type { Permission, Position, Role };

export interface ClubRef {
  id?: string;
  name?: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
}
export interface Club extends ClubRef {
  id: string;
  name: string;
  city?: string | null;
  stadium?: string | null;
  origin: string;
  _count?: { players: number };
}
export interface Gameweek {
  id: string;
  number: number;
  name: string;
  deadlineAt: string;
  status: 'UPCOMING' | 'LIVE' | 'FINISHED' | 'LOCKED';
  isCurrent: boolean;
  averagePoints?: number;
  highestPoints?: number;
  _count?: { fixtures: number };
}
export interface PlayerStats {
  totalPoints: number;
  confirmedPoints: number;
  goals: number;
  assists: number;
  appearances: number;
  minutes: number;
  yellowCards: number;
  redCards: number;
  cleanSheets: number;
  saves: number;
  shotsOnTarget: number;
  form: number;
  selectedByPct: number;
}
export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  position: Position;
  price: number;
  clubId: string;
  shirtNumber: number | null;
  status: string;
  statusNote?: string | null;
  chanceOfPlaying?: number | null;
  expectedReturn?: string | null;
  suspensionMatches?: number;
  /** This season's totals from the official UPL site, before we tracked matches ourselves. */
  seasonStats?: { goals: number; assists: number; yellowCards: number; redCards: number; appearances: number; winPct?: number; drawPct?: number; lossPct?: number; ownGoals?: number; url?: string | null } | null;
  origin: string;
  club: Club;
  stats?: PlayerStats;
}
export interface Fixture {
  id: string;
  kickoffAt: string;
  status: string;
  homeScore: number;
  awayScore: number;
  homeClub: Club;
  awayClub: Club;
  homeClubId: string;
  awayClubId: string;
  venue?: string | null;
  origin: string;
  gameweek?: { id: string; number: number; name?: string; status?: string } | null;
}
export interface EventTypeMeta {
  code: string;
  label: string;
  category: string;
  needsPlayer: boolean;
  requiresVerification: boolean;
  enabled: boolean;
  extended: boolean;
  primary?: boolean;
  playerLabel?: string;
  secondaryLabel?: string;
  secondaryRequired?: boolean;
  secondaryIsOpponent?: boolean;
  description: string;
}
export interface Meta {
  season: { id: string; name: string; competition: string };
  rules: GameRules;
  scoringRules: ScoringRule[];
  currentGameweek: Gameweek | null;
  nextGameweek: Gameweek | null;
  eventTypes: EventTypeMeta[];
  dataSources: { id: string; name: string; kind: string; attribution: string | null }[];
}

export interface Me {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  avatarColor: string;
  avatarUrl: string | null;
  favouriteClubId: string | null;
  followedClubIds: string[];
  followedPlayerIds: string[];
  /** Which alerts to get for followed clubs. */
  clubAlertTypes: ClubAlertType[];
  notifyGoals: boolean;
  notifyDeadlines: boolean;
  canAccessOps: boolean;
  createdAt: string;
}
export interface AuthResponse {
  token: string;
  user: Me;
}

// ---------------------------------------------------------------------------------------
// Fantasy team
export interface SquadEntry {
  id: string;
  playerId: string;
  slot: number;
  isCaptain: boolean;
  isViceCaptain: boolean;
  purchasePrice: number;
  nextOpponent: string | null;
  /** The club's next three matches, coloured by difficulty. */
  nextFixtures?: UpcomingFixture[];
  player: Player;
}
export interface UpcomingFixture {
  gameweek: number | null;
  opponent: string;
  home: boolean;
  difficulty: 1 | 2 | 3 | 4 | 5;
}
export type ChipCode = 'WILDCARD' | 'FREE_HIT' | 'BENCH_BOOST' | 'TRIPLE_CAPTAIN';
export interface ChipState {
  chip: ChipCode;
  label: string;
  short: string;
  help: string;
  status: 'AVAILABLE' | 'ACTIVE' | 'PLAYED' | 'UNAVAILABLE';
  gameweek: number | null;
  left?: number;
}
export interface PointsLine {
  code: string;
  label: string;
  value: number;
  points: number;
}
export interface LivePick {
  playerId: string;
  slot: number;
  isCaptain: boolean;
  isViceCaptain: boolean;
  position: Position;
  player: Player;
  provisionalPoints: number;
  confirmedPoints: number;
  minutes: number;
  multiplier: number;
  counted: boolean;
  subbedIn: boolean;
  subbedOut: boolean;
  teamPoints: number;
  breakdown: { fixtureId: string; provisional: PointsLine[]; confirmed: PointsLine[]; fixtureStatus: string }[];
}
export interface TeamGameweekView {
  gameweek?: number;
  chip?: ChipCode | null;
  average?: number;
  highest?: number;
  managers?: number;
  gameweekRank?: number | null;
  score: { provisional: number; confirmed: number; transferCost: number; transfersMade: number; net: number } | null;
  autoSubs: { outId: string; inId: string }[];
  multiplierTo: string | null;
  picks: LivePick[];
}
export interface TransfersInfo {
  freeTransfers: number;
  unlimited: boolean;
  hitCost: number;
  wildcardsLeft: number;
  wildcardActive: boolean;
  freeHitActive: boolean;
}
export interface MyTeamResponse {
  team: { id: string; name: string; bank: number; totalPoints: number; confirmedTotal: number; freeTransfers: number } | null;
  rank: number;
  squad: SquadEntry[];
  squadValue: number;
  currentGameweek: { id: string; number: number; name: string; status: string } | null;
  nextGameweek: { id: string; number: number; name: string; deadlineAt: string } | null;
  live: TeamGameweekView | null;
  transfersInfo: TransfersInfo;
  chips?: ChipState[];
  /** Next three fixtures for every club, keyed by club id (for players in the transfer market). */
  upcoming?: Record<string, UpcomingFixture[]>;
}
export interface TeamViewResponse {
  team: { name: string; totalPoints: number; user: { displayName: string; avatarColor: string; avatarUrl: string | null } };
  rank: number;
  gameweek: { number: number; name: string } | null;
  view: TeamGameweekView | null;
}
export interface TransferPreview {
  gameweek: number;
  count: number;
  cost: number;
  freeUsed: number;
  freeTransfers: number;
  bankAfter: number;
  unlimited: boolean;
  wildcard: boolean;
  freeHit: boolean;
  issues: { code: string; message: string }[];
}
export interface TransferHistoryItem {
  id: string;
  createdAt: string;
  cost: number;
  isWildcard: boolean;
  isFreeHit: boolean;
  gameweek: { number: number };
  playerIn: Player;
  playerOut: Player;
  priceIn: number;
  priceOut: number;
}
export type LineupDraft = LineupPick & { player: Player; nextOpponent: string | null; nextFixtures?: UpcomingFixture[] };

// ---------------------------------------------------------------------------------------
// Players
export interface PlayerResponse {
  player: Player & { nationality: string | null; source: { name: string; kind: string } | null; priceChanges: { id: string; oldPrice: number; newPrice: number; reason: string; createdAt: string }[] };
  stats: PlayerStats;
  history: {
    fixtureId: string;
    provisionalPoints: number;
    confirmedPoints: number;
    minutes: number;
    fixture: Fixture & { gameweek: { number: number } | null };
    stat: { goals: number; assists: number; yellowCards: number; redCards: number; cleanSheet: number; saves: number } | null;
  }[];
  upcoming: (Fixture & { gameweek: { number: number } | null })[];
}
export interface PlayersResponse {
  total: number;
  players: Player[];
}
export interface LeadersResponse {
  points: (Player & { stats: PlayerStats })[];
  [category: string]: (Player & { stats: PlayerStats })[];
}

// ---------------------------------------------------------------------------------------
// Leagues and cups
export interface StandingsRow {
  rank: number;
  /** Rank before this gameweek's points (null until anyone has scored). */
  lastRank?: number | null;
  teamId: string;
  teamName: string;
  manager: { displayName: string; avatarColor: string; avatarUrl: string | null };
  totalPoints: number;
  confirmedTotal: number;
  gameweekPoints: number;
  gameweekConfirmed: number;
}
export interface Standings {
  gameweek: { id: string; number: number; status: string } | null;
  total: number;
  rows: StandingsRow[];
}
export interface League {
  id: string;
  name: string;
  type: 'CLASSIC' | 'H2H';
  visibility: 'PUBLIC' | 'PRIVATE';
  code: string;
  isSystem: boolean;
  clubId?: string | null;
  club?: { id: string; name?: string; shortName: string; primaryColor: string; secondaryColor: string } | null;
  startGameweek: number;
  myRank?: number | null;
  myLastRank?: number | null;
  category?: LeagueCategory;
  isOwner?: boolean;
  _count: { members: number };
  owner?: { displayName: string } | null;
}
export type LeagueCategory = 'GENERAL' | 'PRIVATE' | 'PUBLIC' | 'H2H';
export interface H2HData {
  teams: Record<string, { id: string; name: string; user: { displayName: string; avatarColor: string; avatarUrl: string | null } }>;
  matches: { id: string; gameweekNumber: number; teamAId: string | null; teamBId: string | null; scoreA: number; scoreB: number; finished: boolean; live: boolean }[];
  table: { teamId: string; played: number; won: number; drawn: number; lost: number; pointsFor: number; leaguePoints: number }[];
}
export interface LeagueResponse {
  league: League;
  me?: { teamId: string | null; isMember: boolean; isOwner: boolean; canLeave: boolean };
  standings?: Standings;
  h2h?: H2HData;
}
export interface CupSummary {
  id: string;
  name: string;
  status: string;
  startGameweek: number;
  league: { name: string } | null;
}
export interface CupResponse {
  cup: { id: string; name: string; status: string; method: string; startGameweek: number; winnerTeamId: string | null; league: { name: string } | null };
  teams: Record<string, { name: string; user: { displayName: string } }>;
  fixtures: {
    id: string;
    round: number;
    roundName: string;
    gameweekNumber: number;
    teamAId: string | null;
    teamBId: string | null;
    seedA: number | null;
    seedB: number | null;
    liveA: number | null;
    liveB: number | null;
    winnerId: string | null;
    gameweekStatus: string;
  }[];
  /** The signed-in manager's team, entered or not. */
  myTeamId: string | null;
}
export type CupFixtureRow = CupResponse['fixtures'][number];
/** A cup I entered, with my latest tie. A null rival is a bye. */
export interface MyCup {
  id: string;
  name: string;
  status: string;
  tie: { roundName: string; gameweekNumber: number; rival: string | null; result: 'WON' | 'LOST' | null };
}
export interface MyLeaguesResponse {
  leagues: League[];
  cups: MyCup[];
}

// ---------------------------------------------------------------------------------------
// Notifications
export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}
export interface NotificationsResponse {
  unread: number;
  items: NotificationItem[];
}

// ---------------------------------------------------------------------------------------
// Match centre
export interface MatchPlayer {
  id: string;
  firstName: string;
  lastName: string;
  position: Position;
  shirtNumber: number | null;
  clubId: string;
}
export interface MatchEventRow {
  id: string;
  clientEventId: string;
  sequence: number;
  code: string;
  side: 'HOME' | 'AWAY' | null;
  minute: number;
  status: string;
  origin: string;
  version: number;
  playerId: string | null;
  secondaryPlayerId: string | null;
  player: MatchPlayer | null;
  secondaryPlayer: MatchPlayer | null;
  recordedBy?: { id: string; displayName: string };
  recordedAt: string;
  clientRecordedAt: string;
  details: Record<string, unknown> | null;
  verifications: { decision: string; createdAt: string; note?: string | null; user?: { id: string; displayName: string } | null }[];
  _count?: { corrections: number };
}
export interface SquadRow {
  id: string;
  playerId: string;
  side: 'HOME' | 'AWAY';
  isStarter: boolean;
  shirtNumber: number | null;
  position: Position;
  player: MatchPlayer;
}
export interface MatchStateResponse {
  fixture: {
    id: string;
    status: MatchStatus;
    homeScore: number;
    awayScore: number;
    kickoffAt: string;
    venue: string | null;
    origin: string;
    periodStartedAt: string | null;
    clockAdjustSec: number;
    homeClubId: string;
    awayClubId: string;
    homeClub: Club;
    awayClub: Club;
    gameweek: { id: string; number: number; name: string; status: string } | null;
    source: { id: string; name: string; kind: string } | null;
  };
  minute: number;
  serverTime: string;
  squad: SquadRow[];
  events: MatchEventRow[];
  assignments?: { userId: string; role: string; user: { id: string; displayName: string; role: string } }[];
  teamStats: { provisional: Record<string, Record<string, number>>; confirmed: Record<string, Record<string, number>> };
  points: {
    playerId: string;
    player: MatchPlayer;
    minutes: number;
    provisionalPoints: number;
    confirmedPoints: number;
    provisionalBreakdown: PointsLine[];
    confirmedBreakdown: PointsLine[];
  }[];
}

// ---------------------------------------------------------------------------------------
// League table, club pages, season stats

export type FormResult = 'W' | 'D' | 'L';
export interface TableRow {
  position: number;
  clubId: string;
  club: Club;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: FormResult[];
}
export interface TableResponse {
  season: string;
  rows: TableRow[];
}
export interface ClubLeader {
  id: string;
  firstName: string;
  lastName: string;
  position: Position;
  value: number;
}
export interface ClubResponse {
  club: Club & { fans: number; followers: number };
  standing: TableRow | null;
  table: TableRow[];
  live: Fixture | null;
  nextFixture: Fixture | null;
  recent: Fixture[];
  upcoming: Fixture[];
  fixtures: Fixture[];
  squad: Player[];
  leaders: { goals: ClubLeader[]; assists: ClubLeader[]; appearances: ClubLeader[]; yellowCards: ClubLeader[] };
  totals: { goalsFor: number; goalsAgainst: number; cleanSheets: number; yellowCards: number; redCards: number; squadSize: number };
}
export type SeasonStatsRow = Pick<Player, 'id' | 'firstName' | 'lastName' | 'position' | 'price' | 'status' | 'club'> & { seasonStats: NonNullable<Player['seasonStats']> };

export interface PotwCandidate {
  player: { id: string; firstName: string; lastName: string; position: Position; club: Club };
  points: number;
  match: string;
  votes: number;
  pct: number;
}
export interface PotwPoll {
  gameweek: { id: string; number: number; name: string };
  totalVotes: number;
  myVote: string | null;
  candidates: PotwCandidate[];
}

/** Team of the Week fan vote. `points` is null when only the scores of the gameweek are known. */
export interface TeamPollCandidate {
  player: { id: string; firstName: string; lastName: string; position: Position; club: Club };
  points: number | null;
  match: string;
  votes: number;
  pct: number;
}
export interface TeamPoll {
  gameweek: { id: string; number: number; name: string };
  basis: 'points' | 'results';
  formations: string[];
  totalVotes: number;
  myTeam: string[] | null;
  fansTeam: { formation: string; playerIds: string[] } | null;
  candidates: TeamPollCandidate[];
}

export interface MatchContextSide {
  standing: TableRow | null;
  /** Up to five matches before this one, oldest first. */
  form: Fixture[];
  toWatch: { id: string; firstName: string; lastName: string; position: Position; goals: number; assists: number }[];
}
export interface MatchContext {
  /** Clubs in the league, for marking the relegation places. */
  clubs: number;
  home: MatchContextSide;
  away: MatchContextSide;
  headToHead: Fixture[];
  news: NewsSummary[];
}

export interface CoverageResponse {
  clubs: number;
  players: number;
  played: number;
  scheduled: number;
  tracked: number;
  events: number;
  verified: number;
  eventTypes: number;
  analysts: number;
  sources: { name: string; kind: string; attribution: string | null; url: string | null }[];
}
