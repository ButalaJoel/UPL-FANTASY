/** Leagues logic shared by web and mobile: FPL-style groups, rank movement and invites. No React. */
import { BRAND } from './brand';
import type { League, LeagueCategory } from './types';

export type Movement = 'up' | 'down' | 'same' | 'none';

/** Up, down or unchanged since before this gameweek, like the FPL arrows. */
export function movement(rank: number | null | undefined, lastRank: number | null | undefined): Movement {
  if (rank == null || lastRank == null) return 'none';
  return rank < lastRank ? 'up' : rank > lastRank ? 'down' : 'same';
}

export const LEAGUE_GROUPS: { key: LeagueCategory; title: string; help: string }[] = [
  { key: 'PRIVATE', title: 'Private leagues', help: 'Leagues with your friends, family or workmates. Join with a code.' },
  { key: 'PUBLIC', title: 'Public leagues', help: 'Open leagues anyone can join.' },
  { key: 'H2H', title: 'Head-to-head leagues', help: 'One rival a week: 3 points for a win, 1 for a draw.' },
  { key: 'GENERAL', title: 'General leagues', help: 'Every team is in Overall. Pick a favourite club to join its fans league.' },
];

export const leagueCategory = (l: Pick<League, 'isSystem' | 'type' | 'visibility' | 'category'>): LeagueCategory =>
  l.category ?? (l.isSystem ? 'GENERAL' : l.type === 'H2H' ? 'H2H' : l.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC');

/** My leagues split into the FPL groups (private, public, head-to-head, general), empty groups dropped. */
export function groupLeagues<L extends Pick<League, 'isSystem' | 'type' | 'visibility' | 'category'>>(leagues: L[]) {
  return LEAGUE_GROUPS.map((g) => ({ ...g, leagues: leagues.filter((l) => leagueCategory(l) === g.key) })).filter((g) => g.leagues.length);
}

/** The link that opens the join page for a league code. */
export const inviteLink = (code: string, origin: string = BRAND.webUrl) => `${origin.replace(/\/$/, '')}/leagues/join/${code}`;

/** Ready-to-send invite text (WhatsApp, SMS, any share sheet). */
export const inviteMessage = (league: Pick<League, 'name' | 'code'>, origin?: string) =>
  `Join my ${BRAND.name} league "${league.name}"! Tap ${inviteLink(league.code, origin)} or enter code ${league.code} in Leagues > Join.`;

export const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
