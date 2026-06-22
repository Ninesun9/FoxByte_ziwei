import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        night: '#05070e',
        panel: 'var(--panel-solid)',
        inset: 'var(--inset)',
        ink: 'var(--ink)',
        inkdim: 'var(--ink-dim)',
        muted: 'var(--muted)',
        accent: 'var(--accent)',
        amber: 'var(--amber)',
        up: 'var(--up)',
        down: 'var(--down)',
        vermillion: 'var(--vermillion)',
        line: 'var(--line)',
        // legacy aliases
        gold: 'var(--amber)',
        goldbright: 'var(--gold-bright)',
        jade: 'var(--up)',
        paper: '#05070e',
        slateAction: 'var(--accent)',
      },
      fontFamily: {
        sans: ['"Noto Sans SC"', 'system-ui', 'sans-serif'],
        display: ['"Chakra Petch"', '"Noto Sans SC"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        latin: ['"Chakra Petch"', 'monospace'],
        brush: ['"Chakra Petch"', '"Noto Sans SC"', 'sans-serif'],
      },
      boxShadow: {
        glow: 'var(--glow)',
      },
    },
  },
  plugins: [forms],
};

export default config;
