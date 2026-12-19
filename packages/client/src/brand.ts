/**
 * The app's name and wording in one place. Change it here and the web and mobile apps follow.
 * Also update apps/mobile/app.json ("name") and the <title> in apps/web/index.html.
 */
export const BRAND = {
  name: 'UPL Fantasy',
  /** Big word in the logo, with `tagline` in small capitals underneath. */
  wordmark: 'UPL',
  tagline: 'fantasy',
  /** The league this app is built around: shown in the header, the Season tab and the launch animation. */
  league: 'Uganda Premier League',
  leagueShort: 'StarTimes UPL',
  /**
   * The league logo is one picture file, used everywhere (header, Season tab icon, launch animation):
   *   web:    apps/web/public/brand/league-logo.png
   *   mobile: apps/mobile/assets/brand/league-logo.png
   * It holds the StarTimes UPL badge JOE supplied (Dec 2026). Using it in public needs the league's permission.
   */
  logoWeb: '/brand/league-logo.png',
  /** The public website, used in league invite links shared from the phone app. */
  webUrl: 'https://upl-fantasy.onrender.com',
  analysts: 'UPL Fantasy analysts',
  disclaimer:
    'An independent, non-commercial school project. Not affiliated with or endorsed by the Uganda Premier League or FUFA. Results come from public sources; players named like "NEC Keeper 1" are placeholders, not real people.',
} as const;

/**
 * Competitions on the Season tab. Only the UPL has data today; the others are listed so fans can see
 * where the app is going, and switch on one by one as we start collecting their results.
 */
export interface Competition {
  id: string;
  name: string;
  short: string;
  tier: string;
  live: boolean;
  /** Which logo file to show: the league's own, or the Big League's. Others show their initials. */
  logo?: 'league' | 'big-league';
}
export const COMPETITIONS: readonly Competition[] = [
  { id: 'upl', name: 'StarTimes Uganda Premier League', short: 'UPL', tier: 'Top flight', live: true, logo: 'league' },
  { id: 'big-league', name: 'FUFA Big League', short: 'Big League', tier: 'Second tier', live: false, logo: 'big-league' },
  { id: 'uganda-cup', name: 'Uganda Cup', short: 'Uganda Cup', tier: 'National cup', live: false },
  { id: 'fufa-drum', name: 'FUFA Drum', short: 'FUFA Drum', tier: 'Provinces', live: false },
  { id: 'masaza', name: 'Masaza Cup', short: 'Masaza', tier: 'Buganda counties', live: false },
  { id: 'fwsl', name: 'FUFA Women Super League', short: 'Women', tier: 'Women', live: false },
];
