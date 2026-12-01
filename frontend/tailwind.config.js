/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: '#222222',
        paper: '#ffffff',
        bone: '#ece2d6',
        smoke: '#4a4846',
        carbon: '#000000',
        iris: '#c094e4',
        blush: '#f09ec4',
        'rose-mist': '#deb3ef',
        meringue: '#ffbe78',
        mint: '#93dfc5',
        seafoam: '#85d6b8',
        'sky-wash': '#9ec8ea',
        'slate-plum': '#574853',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      letterSpacing: {
        tightest: '-0.025em',
        lab: '0.025em',
      },
    },
  },
  plugins: [],
}
