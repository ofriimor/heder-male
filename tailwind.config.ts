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
      },
      borderRadius: { DEFAULT: '6px', lg: '10px', xl: '14px' },
      letterSpacing: { label: '0.04em' },
    },
  },
  plugins: [],
} satisfies Config;
