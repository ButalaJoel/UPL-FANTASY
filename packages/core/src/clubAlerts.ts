/**
 * Alerts for the clubs a fan follows. Every follower gets all of these until they switch some off
 * on the Club alerts page. The keys are stored on the user, so never rename one.
 */
export const CLUB_ALERTS = [
  { key: 'REMINDER', label: 'Match reminder', hint: 'An hour before kick-off' },
  { key: 'LINEUPS', label: 'Line-ups', hint: 'When both starting elevens are in' },
  { key: 'KICK_OFF', label: 'Kick-off', hint: 'The moment the match starts' },
  { key: 'GOALS', label: 'Goals', hint: 'Every goal in their matches, with the score' },
  { key: 'RED_CARDS', label: 'Red cards', hint: 'When a player is sent off' },
  { key: 'FULL_TIME', label: 'Full-time', hint: 'The final score' },
  { key: 'NEWS', label: 'Club news', hint: 'New stories about the club' },
] as const;
export type ClubAlertType = (typeof CLUB_ALERTS)[number]['key'];
export const CLUB_ALERT_KEYS = CLUB_ALERTS.map((a) => a.key) as [ClubAlertType, ...ClubAlertType[]];
