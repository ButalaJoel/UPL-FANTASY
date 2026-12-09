/** League colour tokens (UPL identity v1). Mirrors packages/client/src/theme.ts: change both together. */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0A0B0D', 800: '#15171B', 700: '#1F2228', 600: '#2E323A' },
        pitch: { DEFAULT: '#C8102E', 50: '#FCE8EB', 100: '#F8C6CE', 400: '#E5384F', 600: '#A80D26', 700: '#8F0B21' },
        gold: { DEFAULT: '#FFCD00', 50: '#FFF8D6', 100: '#FFEC99', 600: '#D9A800' },
        clay: { DEFAULT: '#EA580C', 50: '#FFEDD5', 600: '#C2410C' },
        win: { DEFAULT: '#12A150', 50: '#E3F6EA', 700: '#0A6E36' },
        grass: { DEFAULT: '#0E7C66', 700: '#09503F' },
        sky: { DEFAULT: '#3A86FF' },
        paper: '#F5F5F2',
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
