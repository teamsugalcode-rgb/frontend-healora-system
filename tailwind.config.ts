import type { Config } from 'tailwindcss';

/**
 * Healora palette: pink, dark pink, and white.
 * Text and buttons use brand-700 (dark pink) on white, which meets WCAG AA contrast (NFR-4.3).
 */
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#FFF1F6',
          100: '#FFE2EE',
          200: '#FFC6DD',
          300: '#FF99C2',
          400: '#F865A3',
          500: '#EC4089', // pink
          600: '#D42371',
          700: '#B0175C', // dark pink
          800: '#8E1450',
          900: '#701240',
          950: '#44061F',
        },
        ink: '#2B1420',
        muted: '#6E5563',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(112, 18, 64, 0.06), 0 4px 16px rgba(112, 18, 64, 0.06)',
      },
    },
  },
  plugins: [],
};

export default config;
