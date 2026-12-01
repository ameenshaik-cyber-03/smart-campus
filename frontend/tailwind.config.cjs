/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EEF2FF',
          100: '#E0E7FF',
          200: '#C7D2FE',
          300: '#A5B4FC',
          400: '#818CF8',
          500: '#6478E8',
          600: '#4F46E5',
          700: '#4338CA',
          800: '#3730A3',
          900: '#312E81',
        },
        campus: {
          bg: '#FFFFFF',
          card: '#FFFFFF',
          subtle: '#F7F8FA',
          sidebar: '#FAFAFB',
          border: '#E8EAED',
          text: '#202124',
          muted: '#777F89',
        },
        dark: {
          bg: '#0F172A',
          card: '#1E293B',
          subtle: '#182234',
          sidebar: '#0B1120',
          border: '#334155',
          text: '#F8FAFC',
          muted: '#94A3B8',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'subtle': '0 1px 2px 0 rgba(16, 24, 40, 0.04)',
        'card': '0 1px 3px 0 rgba(16, 24, 40, 0.04), 0 1px 2px -1px rgba(16, 24, 40, 0.03)',
        'tactile': '0 1px 2px rgba(16, 24, 40, 0.05), 0 8px 24px -4px rgba(16, 24, 40, 0.06), inset 0 1px 0 0 rgba(255, 255, 255, 0.8)',
        'elevated': '0 12px 32px -4px rgba(16, 24, 40, 0.08), 0 4px 12px -2px rgba(16, 24, 40, 0.04)',
        'glow-brand': '0 0 0 1px rgba(100, 120, 232, 0.15), 0 8px 20px -4px rgba(100, 120, 232, 0.25)',
      }
    },
  },
  plugins: [],
};
