/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    screens: {
      sm: '640px',
      // TV, computador e celular deitado: abas em cima, lista à esquerda e vídeo à direita.
      tv: { raw: '(min-width: 900px), (min-width: 640px) and (orientation: landscape)' },
      xl: '1280px',
      // Celular deitado: pouca altura.
      low: { raw: '(orientation: landscape) and (max-height: 480px)' },
    },
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        subtle: 'var(--subtle)',
        pill: 'var(--pill)',
        hair: 'var(--hair)',
        label: 'var(--label)',
        'label-2': 'var(--label-2)',
        accent: 'var(--accent)',
        soft: 'var(--soft)',
        live: 'var(--live)',
        alert: 'var(--alert)',
        primary: '#7c3aed',
        'primary-press': '#6d28d9',
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
