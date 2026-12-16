import type { Config } from 'tailwindcss';

/**
 * Palette (Combination #119)
 *   ink  — Dark Tyrian Blue  #12354e  (text, structure, primary)
 *   mist — Light Glaucous Blue #a5c8d1 (surfaces, lines, quiet emphasis)
 *   teal — Benzol Green #00978d       (the room itself: מל"א lessons, success)
 *   sun  — #ffefae                     (used sparingly: "needs attention", today)
 */
export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /** Page background: a warm, quiet off-white that sits between the yellow and the blues. */
        paper: '#f8f6f0',
        ink: {
          50: '#eef3f6',
          100: '#d8e3ea',
          200: '#b3c7d4',
          300: '#86a3b6',
          400: '#5a7f97',
          500: '#3a6280',
          600: '#244c69',
          700: '#1a405c',
          800: '#12354e',
          900: '#0b2436',
        },
        mist: {
          50: '#f5f9fa',
          100: '#ebf3f5',
          200: '#d5e6eb',
          300: '#bcd7de',
          400: '#a5c8d1',
          500: '#7fadb9',
          600: '#5b8e9c',
        },
        teal: {
          50: '#e8f6f5',
          100: '#c7eae7',
          200: '#94d6d0',
          500: '#00978d',
          600: '#007f77',
          700: '#00675f',
        },
        sun: {
          50: '#fffcef',
          100: '#fff7d6',
          200: '#ffefae',
          400: '#f0d56a',
          700: '#6e5600',
        },
      },
      fontFamily: {
        sans: ['Assistant', 'system-ui', 'sans-serif'],
        display: ['"Secular One"', 'Assistant', 'sans-serif'],
        madefor: ['"Wix Madefor Text"', 'Assistant', 'sans-serif'],
      },
      borderRadius: { DEFAULT: '6px', lg: '10px', xl: '14px' },
      letterSpacing: { label: '0.04em' },
      keyframes: {
        enter: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        'in-right': { from: { opacity: '0', transform: 'translateX(55%) rotate(10deg)' }, to: { opacity: '1', transform: 'none' } },
        'in-left': { from: { opacity: '0', transform: 'translateX(-55%) rotate(-10deg)' }, to: { opacity: '1', transform: 'none' } },
        settle: { '0%': { transform: 'scale(1)' }, '45%': { transform: 'scale(1.06)' }, '100%': { transform: 'scale(1)' } },
        rise: { from: { opacity: '0', transform: 'translateY(14px)' }, to: { opacity: '1', transform: 'none' } },
        out: { to: { opacity: '0', transform: 'translateY(-4%)', visibility: 'hidden' } },
        pulse2: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.35' } },
      },
      animation: {
        enter: 'enter .35s cubic-bezier(.2,.7,.2,1) both',
        'in-right': 'in-right .65s cubic-bezier(.2,.8,.2,1) both',
        'in-left': 'in-left .65s cubic-bezier(.2,.8,.2,1) both',
        settle: 'settle .5s ease-out .62s both',
        rise: 'rise .5s cubic-bezier(.2,.7,.2,1) both',
        out: 'out .45s cubic-bezier(.7,0,.3,1) forwards',
        pulse2: 'pulse2 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
