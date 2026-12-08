// How each /motion piece is framed on the globe: a micro-interaction shot.
// The component, zoomed in, on its own color, with a few of its neighbors
// in the same UI running off the edges of the frame, so it reads as a crop
// of a real product rather than a demo on a blank card. Every tile gets a
// different color, as if each came from a different app.
//
// `tile` is the frame's color. `tokens` retheme the component itself
// through the site's tokens, which every stage's CSS is written in: --bg is
// a component's own fill, --surface a quieter fill inside it.

export interface Scene {
  /** The frame behind everything. */
  tile: string;
  /** Opened from the globe as the piece itself, to try; otherwise its
   *  recording plays. */
  live?: boolean;
  /** The component's colors. */
  tokens: Record<string, string>;
}

const light = (accent: string, ink = '#17161A') => ({
  '--bg': '#FFFFFF',
  '--surface': '#F4F3F7',
  '--line': 'rgb(23 22 26 / 0.1)',
  '--ink': ink,
  '--muted': 'rgb(23 22 26 / 0.55)',
  '--accent': accent,
  '--money': accent,
});
const dark = (accent: string) => ({
  '--bg': '#141416',
  '--surface': '#1E1E21',
  '--line': 'rgb(255 255 255 / 0.1)',
  '--ink': '#F2F2F3',
  '--muted': 'rgb(242 242 243 / 0.55)',
  '--accent': accent,
  '--money': accent,
});

export const SCENES: Record<string, Scene> = {
  // vers1ons, where these four shipped: its own dark UI and green money.
  'drop-swap': { tile: '#0a0a0b', tokens: {} },
  'read-to-sign': { tile: '#0a0a0b', tokens: {} },
  'split-balancer': { tile: '#0a0a0b', tokens: {} },
  'tape-slider': { tile: '#0a0a0b', tokens: {} },
  // Invented apps. The live ones open as the piece itself, to try.
  'drag-reorder': { live: true, tile: '#3d5f88', tokens: light('#1d1d1f') },
  'spring-toggle': { live: true, tile: '#141012', tokens: light('#D6336C', '#2A0F1A') },
  'number-ticker': { tile: '#7F98B4', tokens: light('#0E8F5E', '#0B2A1E') },
  'swipe-delete': { live: true, tile: '#B8D8C0', tokens: { ...light('#1F5FD6', '#0D1B33'), '--warn': '#E5484D' } },
  'toast-stack': { tile: '#e0a650', tokens: light('#0a64d8') },
  'hold-to-confirm': { live: true, tile: '#2E4740', tokens: { ...light('#3E63F5', '#101830'), '--bg': '#F5F7FF' } },
  'quote-rotator': { tile: '#ffffff', tokens: {} },
  'cross-morph': { tile: '#ffffff', tokens: {} },
  'dot-field': { tile: '#ffffff', tokens: {} },
  'dot-number': { tile: '#ffffff', tokens: {} },
  scramble: { tile: '#E9E6DF', tokens: { '--bg': '#E9E6DF', '--ink': '#1B1A18', '--line': 'rgb(27 26 24 / 0.12)' } },
};
