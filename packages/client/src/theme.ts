/**
 * League colours, taken from the StarTimes UPL logo: UPL blue, UPL orange and a deep navy. Mirrors apps/web/tailwind.config.js;
 * mobile StyleSheets use these. Token names are kept from v0 so every screen follows:
 * `pitch` is the main brand colour (UPL blue), `gold` the accent (UPL orange), `ink` the deep navy.
 * `win` is for good news (wins, subs in, price rises) and `grass` for drawn football pitches.
 */
export const colors = {
  ink: '#0A1F3C',
  paper: '#F4F6F9',
  white: '#FFFFFF',
  pitch: '#0E65AC',
  pitchDark: '#08457A',
  pitchLight: '#E6F0F9',
  gold: '#EA8023',
  goldLight: '#FDF0E4',
  clay: '#DC2626',
  clayLight: '#FEE2E2',
  win: '#12A150',
  winLight: '#E3F6EA',
  winDark: '#0A6E36',
  grass: '#0E7C66',
  grassDark: '#09503F',
  sky: '#3A86FF',
  muted: 'rgba(10,31,60,0.58)',
  faint: 'rgba(10,31,60,0.07)',
  line: 'rgba(10,31,60,0.1)',
} as const;

export const fonts = { display: 'Sora', body: 'Inter', mono: 'JetBrains Mono' } as const;

export const ORIGIN_SHORT: Record<string, string> = { SAMPLE: 'Sample', MANUAL: 'Manual', IMPORTED: 'Imported', DEVICE: 'Device', VIDEO: 'Video' };

export const POSITION_COLOR: Record<string, string> = { GK: '#EA8023', DEF: '#12A150', MID: '#0E65AC', FWD: '#DC2626' };
