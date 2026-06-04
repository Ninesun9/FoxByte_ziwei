import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#f6f1e6',
        ink: '#1d2430',
        muted: '#667085',
        gold: '#b88728',
        slateAction: '#263246',
      },
    },
  },
  plugins: [forms],
};

export default config;
