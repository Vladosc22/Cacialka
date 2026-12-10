/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#050506',
        card: '#18181c', // image area / primary card
        card2: '#232328', // text area, inputs, secondary buttons
        line: '#2e2e35',
        muted: '#9a9aa3',
        faint: '#62626b',
        accent: '#3d8bff',
        good: '#30d158',
        warn: '#ffb340',
        bad: '#ff453a',
      },
      fontFamily: {
        // System stack: SF Pro on iPhone, no web font to download (works offline).
        sans: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'sans-serif'],
      },
      transitionTimingFunction: { out: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    },
  },
  plugins: [],
};
