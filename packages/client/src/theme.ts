/**
 * League colours (UPL identity v1: Uganda's black, yellow and red). Mirrors apps/web/tailwind.config.js;
 * mobile StyleSheets use these. Token names are kept from v0 so every screen follows:
 * `pitch` is the main brand colour (UPL red), `gold` the accent (UPL yellow), `ink` the near-black.
 * `win` is for good news (wins, subs in, price rises) and `grass` for drawn football pitches.
 * When the UPL marketing team shares their exact brand codes, change them here and in tailwind.config.js.
 */
export const colors = {
  ink: '#0A0B0D',
  paper: '#F5F5F2',
  white: '#FFFFFF',
  pitch: '#C8102E',
  pitchDark: '#8F0B21',
  pitchLight: '#FCE8EB',
  gold: '#FFCD00',
  goldLight: '#FFF8D6',
  clay: '#EA580C',
  clayLight: '#FFEDD5',
  win: '#12A150',
  winLight: '#E3F6EA',
  winDark: '#0A6E36',
  grass: '#0E7C66',
  grassDark: '#09503F',
  sky: '#3A86FF',
  muted: 'rgba(10,11,13,0.55)',
  faint: 'rgba(10,11,13,0.08)',
  line: 'rgba(10,11,13,0.1)',
} as const;

export const fonts = { display: 'Sora', body: 'Inter', mono: 'JetBrains Mono' } as const;

export const ORIGIN_SHORT: Record<string, string> = { SAMPLE: 'Sample', MANUAL: 'Manual', IMPORTED: 'Imported', DEVICE: 'Device', VIDEO: 'Video' };

export const POSITION_COLOR: Record<string, string> = { GK: '#E0A800', DEF: '#12A150', MID: '#3A86FF', FWD: '#C8102E' };
