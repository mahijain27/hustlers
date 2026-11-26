/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: 'rgb(var(--color-primary) / <alpha-value>)',
        'background-light': 'rgb(var(--color-background-light) / <alpha-value>)',
        'background-dark': 'rgb(var(--color-background-dark) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        'surface-muted': 'rgb(var(--color-surface-muted) / <alpha-value>)',
        border: 'rgb(var(--color-border) / <alpha-value>)',
        foreground: 'rgb(var(--color-foreground) / <alpha-value>)',
        muted: 'rgb(var(--color-foreground-muted) / <alpha-value>)',
        // Legacy names kept so existing pages keep working:
        // accent-pink  -> lime highlight, deep-purple -> pine ink
        'accent-pink': 'rgb(var(--color-accent) / <alpha-value>)',
        'deep-purple': 'rgb(var(--color-ink) / <alpha-value>)',
        accent: 'rgb(var(--color-accent) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        mint: 'rgb(var(--color-mint) / <alpha-value>)',
        sky: 'rgb(var(--color-sky) / <alpha-value>)',
        lilac: 'rgb(var(--color-lilac) / <alpha-value>)',
        peach: 'rgb(var(--color-peach) / <alpha-value>)',
        success: 'rgb(var(--color-success) / <alpha-value>)',
        danger: 'rgb(var(--color-danger) / <alpha-value>)',
        warning: 'rgb(var(--color-warning) / <alpha-value>)',
        info: 'rgb(var(--color-info) / <alpha-value>)',
      },
      fontFamily: {
        display: ['Manrope', 'system-ui', 'sans-serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"Space Mono"', 'ui-monospace', 'SFMono-Regular'],
      },
      borderRadius: {
        DEFAULT: '0.375rem',
        lg: '0.75rem',
        xl: '1rem',
        '2xl': '1.25rem',
        '3xl': '1.75rem',
        '4xl': '2.25rem',
        full: '9999px',
      },
      boxShadow: {
        soft: '0 1px 2px rgb(14 42 39 / 0.04), 0 12px 32px -16px rgb(14 42 39 / 0.18)',
        lift: '0 2px 4px rgb(14 42 39 / 0.05), 0 24px 48px -20px rgb(14 42 39 / 0.28)',
      },
    },
  },
  plugins: [],
};
