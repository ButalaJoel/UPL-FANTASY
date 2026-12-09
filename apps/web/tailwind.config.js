/** League colour tokens (UPL identity v1). Mirrors packages/client/src/theme.ts: change both together. */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0A1F3C', 800: '#10294B', 700: '#17345C', 600: '#23446F' },
        pitch: { DEFAULT: '#0E65AC', 50: '#E6F0F9', 100: '#C3DAF0', 400: '#2F86CF', 600: '#0B5592', 700: '#08457A' },
        gold: { DEFAULT: '#EA8023', 50: '#FDF0E4', 100: '#FAD3AE', 600: '#C9661A' },
        clay: { DEFAULT: '#DC2626', 50: '#FEE2E2', 600: '#B91C1C' },
        win: { DEFAULT: '#12A150', 50: '#E3F6EA', 700: '#0A6E36' },
        grass: { DEFAULT: '#0E7C66', 700: '#09503F' },
        sky: { DEFAULT: '#3A86FF' },
        paper: '#F4F6F9',
      },
      fontFamily: {
        display: ['Sora', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: { card: '0 1px 2px rgba(10,11,13,.06), 0 4px 16px rgba(10,11,13,.06)' },
    },
  },
  plugins: [],
};
