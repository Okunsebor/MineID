/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        'mine-green': {
          900: '#1B4332',
          700: '#2D6A4F',
        },
        'ochre': {
          500: '#C08A2E',
        },
        'status': {
          verified: '#2E7D32',
          flagged: '#C77C00',
          rejected: '#B3261E',
        },
        'surface': '#F7F5F0',
        'ink': {
          DEFAULT: '#1C1C1C',
          muted: '#6B6B6B',
        },
        'divider': '#E3E1D9',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
