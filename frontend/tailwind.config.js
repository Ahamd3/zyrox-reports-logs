/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Every value comes from the ZYROX palette sheet. The RGB triplets live
        // in src/styles/zyrox-theme.css (:root), so a re-theme is one file.
        z: {
          base: 'rgb(var(--z-base) / <alpha-value>)',
          sidebar: 'rgb(var(--z-sidebar) / <alpha-value>)',
          panel: 'rgb(var(--z-panel) / <alpha-value>)',
          elevated: 'rgb(var(--z-elevated) / <alpha-value>)',
          active: 'rgb(var(--z-active) / <alpha-value>)',
          line: 'rgb(var(--z-line) / <alpha-value>)',
          glow: 'rgb(var(--z-glow) / <alpha-value>)',
          blue: 'rgb(var(--z-blue) / <alpha-value>)',
          bluelight: 'rgb(var(--z-bluelight) / <alpha-value>)',
          cyan: 'rgb(var(--z-cyan) / <alpha-value>)',
          purple: 'rgb(var(--z-purple) / <alpha-value>)',
          purplelight: 'rgb(var(--z-purplelight) / <alpha-value>)',
          success: 'rgb(var(--z-success) / <alpha-value>)',
          teal: 'rgb(var(--z-teal) / <alpha-value>)',
          danger: 'rgb(var(--z-danger) / <alpha-value>)',
          warning: 'rgb(var(--z-warning) / <alpha-value>)',
          info: 'rgb(var(--z-info) / <alpha-value>)',
          ink: 'rgb(var(--z-ink) / <alpha-value>)',
          body: 'rgb(var(--z-body) / <alpha-value>)',
          muted: 'rgb(var(--z-muted) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      fontSize: { '2xs': ['10px', '14px'] },
      boxShadow: {
        'glow-blue': '0 8px 22px -6px rgba(30, 144, 255, 0.55)',
        'glow-soft': '0 0 24px rgba(26, 140, 255, 0.18)',
        'glow-cyan': '0 0 18px rgba(2, 198, 254, 0.45)',
        card: '0 18px 40px -28px rgba(0, 8, 23, 0.9)',
      },
      backgroundImage: {
        'panel-grad': 'linear-gradient(160deg, #00132f 0%, #000c25 100%)',
        'app-grad':
          'radial-gradient(120% 80% at 70% -10%, rgba(7, 48, 110, 0.33) 0%, rgba(0, 8, 23, 0) 60%)',
        'active-grad': 'linear-gradient(90deg, #0a4fc7 0%, #00205e 100%)',
        'brand-grad': 'linear-gradient(90deg, #1e90ff 0%, #02c6fe 100%)',
        'cta-grad': 'linear-gradient(180deg, #2ea8ff 0%, #0a6ee0 100%)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: { 'fade-in': 'fade-in 180ms ease-out' },
    },
  },
  plugins: [],
}
