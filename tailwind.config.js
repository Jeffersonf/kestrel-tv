/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: '#000000',
        surface: '#1c1c1e',
        'surface-raised': '#2c2c2e',
        'surface-pressed': '#3a3a3c',
        'segment-thumb': '#5b5b60',
        sep: '#38383a',
        label: '#ffffff',
        'label-2': '#a1a1a8',
        'label-3': '#6e6e74',
        live: '#30d158',
        alert: '#e60128',
        'alert-text': '#ff4d63',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
