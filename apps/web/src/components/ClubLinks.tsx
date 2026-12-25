import { clubLinks, type ClubLinkKind } from '@kiwanja/client';
import { Facebook, Globe, Instagram, MessageCircle, Music2, Youtube } from 'lucide-react';
import type { ReactNode } from 'react';

const ICONS: Record<ClubLinkKind, ReactNode> = {
  website: <Globe className="h-4 w-4" />,
  facebook: <Facebook className="h-4 w-4" />,
  x: null, // its name is its logo
  instagram: <Instagram className="h-4 w-4" />,
  tiktok: <Music2 className="h-4 w-4" />,
  youtube: <Youtube className="h-4 w-4" />,
  whatsapp: <MessageCircle className="h-4 w-4" />,
};

/** The club's official website and social accounts. Shows nothing when none are confirmed. */
export function ClubLinks({ clubName }: { clubName: string }) {
  const links = clubLinks(clubName);
  if (!links.length) return null;
  return (
    <nav aria-label={`${clubName} official links`} className="flex flex-wrap gap-2">
      {links.map((l) => (
        <a
          key={l.kind}
          href={l.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${clubName} on ${l.label}`}
          className="flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-ink shadow-sm ring-1 ring-ink/10 hover:ring-pitch/50"
        >
          {ICONS[l.kind]} {l.label}
        </a>
      ))}
    </nav>
  );
}
