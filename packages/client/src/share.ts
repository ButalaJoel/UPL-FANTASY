/** What the share buttons send: one line of text and a link to the public website. Same on web and mobile. */
import { BRAND } from './brand';
import { isFinished, isLive, playerName } from './format';

export interface ShareItem {
  text: string;
  url: string;
}
const link = (path: string) => `${BRAND.webUrl}${path}`;

interface SharedMatch {
  id: string;
  status: string;
  homeScore: number;
  awayScore: number;
  homeClub: { name: string };
  awayClub: { name: string };
}
export const shareMatch = (f: SharedMatch): ShareItem => {
  const score = `${f.homeClub.name} ${f.homeScore}-${f.awayScore} ${f.awayClub.name}`;
  return { text: isLive(f.status) ? `Live: ${score}` : isFinished(f.status) ? `Full-time: ${score}` : `${f.homeClub.name} v ${f.awayClub.name}`, url: link(`/match/${f.id}`) };
};
export const shareClub = (c: { id: string; name: string }): ShareItem => ({ text: `${c.name} on ${BRAND.name}: news, fixtures and squad`, url: link(`/clubs/${c.id}`) });
export const sharePlayer = (p: { id: string; firstName: string; lastName: string; club: { name: string } }): ShareItem => ({ text: `${playerName(p)} (${p.club.name}) on ${BRAND.name}`, url: link(`/players/${p.id}`) });
export const shareArticle = (a: { slug: string; title: string }): ShareItem => ({ text: a.title, url: link(`/news/${a.slug}`) });
export const shareTable = (season?: string): ShareItem => ({ text: `The UPL table${season ? `, ${season}` : ''}`, url: link('/table') });
export const shareTeamVote = (gameweek: string, voted: boolean): ShareItem => ({ text: voted ? `I picked my UPL Team of the Week for ${gameweek}. Pick yours:` : `Pick your UPL Team of the Week for ${gameweek}:`, url: link('/team-of-the-week') });

/** For apps without their own share sheet. */
export const shareMessage = (s: ShareItem) => `${s.text}\n${s.url}`;
export const shareTargets = (s: ShareItem) => [
  { key: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(shareMessage(s))}` },
  { key: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(s.url)}` },
  { key: 'x', label: 'X', href: `https://x.com/intent/post?text=${encodeURIComponent(s.text)}&url=${encodeURIComponent(s.url)}` },
];
