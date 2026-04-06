/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0b1326",
        surface: "#0b1326",
        "surface-low": "#131b2e",
        "surface-high": "#222a3d",
        "surface-highest": "#2d3449",
        "surface-bright": "#31394d",
        primary: "#adc7ff",
        "primary-container": "#4a8eff",
        success: "#4edea3",
        warning: "#f59e0b",
        danger: "#ffb2b7",
        "on-surface": "#dae2fd",
        "on-surface-variant": "#c1c6d7",
      },
      spacing: {
        'xs': 'var(--space-xs)',
        'sm': 'var(--space-sm)',
        'md': 'var(--space-md)',
        'lg': 'var(--space-lg)',
        'xl': 'var(--space-xl)',
        '2xl': 'var(--space-2xl)',
      },
    },
  },
  plugins: [],
}
