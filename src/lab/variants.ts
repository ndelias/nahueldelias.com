// The design lab: layouts of a page tried side by side, in development
// only (/_lab). Each variant records where it sits on the variation dial,
// per layer: 0 is a close refinement of what's live, 100 an all-new
// direction. Rounds 1 to 6 (November to December 2026) ran the homepage
// and About through it; round 6's picks shipped as Works (/) and About
// (/about), and they're what's here now.

export interface Dial {
  /** Tokens: color, type, spacing, radius, motion. */
  system: number;
  /** Structure: what comes first, how big, in what order. */
  layout: number;
}

export interface Variant {
  id: string;
  name: string;
  /** One line: what this layout tries. */
  idea: string;
  dial: Dial;
  /** Where it renders. The baseline is the live site. */
  href: string;
  /** The round it came from: 2 combines parts of round 1's layouts. */
  round?: number;
}

export const BASELINE: Variant = {
  id: 'today',
  name: 'Today',
  idea: 'The live homepage, for comparison.',
  dial: { system: 0, layout: 0 },
  href: 'https://nahueldelias.com/',
};

export const HOME_VARIANTS: Variant[] = [
  // What shipped from round 6 (2026-12-08), the live pages themselves, as
  // the starting point for the next round. The earlier rounds' layouts
  // were cleared out once these shipped; they're in git history.
  {
    id: 'works',
    name: 'Works (live)',
    idea: 'The homepage: the ND mark and the line, then a card per project, seen as a grid, one per row, or a list.',
    dial: { system: 0, layout: 0 },
    href: '/_lab/home/works/',
    round: 6,
  },
  {
    id: 'about',
    name: 'About (live)',
    idea: 'The name huge beside his photos in duotones, the line over three bars, then about me, two projects to start with, how I think, experience, education, and a big Get in touch.',
    dial: { system: 0, layout: 0 },
    href: '/_lab/home/about/',
    round: 6,
  },
];
