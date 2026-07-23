/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        'mine-green-900': '#1B4332',
        'mine-green-700': '#2D6A4F',
        'ochre-500': '#C08A2E',
        'surface': '#F7F5F0',
        'ink': '#1C1C1C',
        'divider': '#E3E1D9',
      },
    },
  },
  plugins: [],
};
