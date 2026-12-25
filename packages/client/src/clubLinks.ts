/**
 * Official club websites and social accounts, checked on 25 Dec 2026. Every social account here is
 * linked from the club's own website. Clubs without a confirmed website are left out on purpose:
 * add them only once the club confirms its accounts.
 */
export type ClubLinkKind = 'website' | 'facebook' | 'x' | 'instagram' | 'tiktok' | 'youtube' | 'whatsapp';
export interface ClubLink {
  kind: ClubLinkKind;
  label: string;
  url: string;
}

const LABELS: Record<ClubLinkKind, string> = { website: 'Website', facebook: 'Facebook', x: 'X', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', whatsapp: 'WhatsApp' };

const OFFICIAL: Record<string, Partial<Record<ClubLinkKind, string>>> = {
  'BUL FC': {
    website: 'https://bulfc.co.ug/',
    facebook: 'https://www.facebook.com/Bulfcjinja/',
    x: 'https://x.com/Bulfc1',
    instagram: 'https://www.instagram.com/bulfc1/',
    tiktok: 'https://www.tiktok.com/@bulfc18',
    youtube: 'https://www.youtube.com/@bulfctv6558',
  },
  'Entebbe UPPC FC': {
    website: 'https://uppcfc.go.ug/',
    x: 'https://x.com/UPPC_FC',
    youtube: 'https://www.youtube.com/@UPPC_FC',
  },
  'KCCA FC': {
    website: 'https://www.kccafc.co.ug/',
    facebook: 'https://www.facebook.com/kccafc',
    x: 'https://x.com/KCCAFC',
    instagram: 'https://www.instagram.com/kccafc/',
    tiktok: 'https://www.tiktok.com/@kccafc',
    youtube: 'https://www.youtube.com/channel/UCzPOF1A0saRcNoyuparMDcA',
    whatsapp: 'https://whatsapp.com/channel/0029VajiTRVI1rcgOOsmrR1a',
  },
  // Not kitarafc.co.ug: that old address now shows gambling spam.
  'Kitara FC': {
    website: 'https://kitarafc.ug/',
    facebook: 'https://www.facebook.com/kitarafc',
    x: 'https://x.com/KitarafcHoima',
    youtube: 'https://www.youtube.com/channel/UC57xJTpt9U9dkkHyKEGQMLA',
  },
  'Lugazi FC': {
    website: 'https://lugazifc.com/',
    facebook: 'https://facebook.com/LugaziFC',
    x: 'https://x.com/LugaziFC',
    instagram: 'https://www.instagram.com/lugazifc/',
    youtube: 'https://www.youtube.com/@lugazifc',
  },
  'SC Villa': {
    website: 'https://scvilla.co.ug/',
    facebook: 'https://www.facebook.com/SCVillaJogooUg',
    x: 'https://x.com/SCVillaJogoo',
    instagram: 'https://www.instagram.com/sportsclubvilla',
    youtube: 'https://www.youtube.com/@SCVillaOfficial',
  },
  'URA FC': {
    website: 'https://www.urafc.co.ug/',
    facebook: 'https://www.facebook.com/urafc/',
    x: 'https://x.com/URAFC_Official',
    instagram: 'https://www.instagram.com/ura_fc/',
    tiktok: 'https://www.tiktok.com/@urafc',
    youtube: 'https://www.youtube.com/@URAFCUG',
  },
  'Vipers SC': {
    website: 'https://viperssc.co.ug/',
    facebook: 'https://www.facebook.com/scvipers/',
    x: 'https://x.com/VipersSC',
    instagram: 'https://instagram.com/vipersscug/',
    youtube: 'https://www.youtube.com/channel/UCXwEttvqkgocg7DGgJP-Zzg',
  },
};

/** Confirmed official links of a club, website first. Empty when none are confirmed. */
export function clubLinks(clubName: string): ClubLink[] {
  const links = OFFICIAL[clubName.trim()] ?? {};
  return (Object.keys(LABELS) as ClubLinkKind[]).flatMap((kind) => (links[kind] ? [{ kind, label: LABELS[kind], url: links[kind] }] : []));
}

export const CLUBS_WITH_LINKS = Object.keys(OFFICIAL);
