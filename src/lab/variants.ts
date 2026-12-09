// The design lab: layouts of a page tried side by side, in development
// only (/_lab). Each variant records where it sits on the variation dial,
// per layer: 0 is a close refinement of what's live, 100 an all-new
// direction. Round 1 (homepage) keeps the design system close and varies
// the layout. Round 2 combines the parts Nahuel picked from round 1, and
// round 3 builds on Split, his pick after seeing round 2. Round 4 tries
// three ways the old homepage's lines could come back on the homepage, and
// round 5 three ways to lay out the five steps with them. Round 6 makes the
// Work page the homepage, four ways.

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
  // The live site, not the dev server's /, which is now round 3 itself.
  href: 'https://nahueldelias.com/',
};

export const HOME_VARIANTS: Variant[] = [
  // Round 6, second pass: the opening Nahuel pointed to (the mark large in
  // a screen of dots, one big statement), over each way of showing the work.
  {
    id: 'v2s-grid',
    name: 'F · Statement + Grid',
    idea: 'The dotted mark and a big statement, then the work in ruled cells.',
    dial: { system: 45, layout: 70 },
    href: '/_lab/home/v2s-grid/',
    round: 6,
  },
  // Versions of F (2026-12-08): Nahuel's pick, to see it varied. Same mark,
  // statement and cells; one thing changes in each.
  // The About page (2026-12-08), after the reference Nahuel saved, in the
  // homepage's language. At /about once it ships.
  {
    id: 'about',
    name: 'About · A (colour)',
    idea: 'The name huge beside a tilted portrait, a short bio and numbers, then about me, two projects to start with, how I think, experience, and a big Get in touch.',
    dial: { system: 35, layout: 60 },
    href: '/_lab/home/about/',
    round: 6,
  },
  {
    id: 'about-metal',
    name: 'About · B (chrome)',
    idea: 'About A with the photos in chrome instead of Bauhaus duotones, a steel block behind them, and a sheen as each one arrives.',
    dial: { system: 35, layout: 60 },
    href: '/_lab/home/about-metal/',
    round: 6,
  },
  // The side nav (v2f-cards-side, about-side) was tried on 2026-12-08;
  // Nahuel kept the top header. SideNav.astro is parked, unlisted.
  {
    id: 'v2f-cards',
    name: 'F6 · Cards',
    idea: 'F5 with the title on top: what it is and what I did under it, then the frame; softly rounded cards.',
    dial: { system: 35, layout: 70 },
    href: '/_lab/home/v2f-cards/',
    round: 6,
  },
  {
    id: 'v2f-art',
    name: 'F5 · Compact',
    idea: 'F2 with the mark and statement smaller, so the work shows sooner; the intro lands the ND in place.',
    dial: { system: 40, layout: 70 },
    href: '/_lab/home/v2f-art/',
    round: 6,
  },
  {
    id: 'v2f-framed',
    name: 'F1 · All in the grid',
    idea: 'The mark and statement are the first row of ruled cells; the page is one grid.',
    dial: { system: 55, layout: 70 },
    href: '/_lab/home/v2f-framed/',
    round: 6,
  },
  {
    id: 'v2f-hairline',
    name: 'F2 · Hairline',
    idea: 'The same grid in 1px light rules; a thin yellow line on hover.',
    dial: { system: 25, layout: 70 },
    href: '/_lab/home/v2f-hairline/',
    round: 6,
  },
  {
    id: 'v2f-strip',
    name: 'F3 · Strip',
    idea: 'All four side by side; the one you point at widens and plays.',
    dial: { system: 45, layout: 80 },
    href: '/_lab/home/v2f-strip/',
    round: 6,
  },
  {
    id: 'v2f-split',
    name: 'F4 · Split',
    idea: 'The mark and statement hold still on the left; the cells scroll on the right.',
    dial: { system: 45, layout: 75 },
    href: '/_lab/home/v2f-split/',
    round: 6,
  },
  {
    id: 'v2s-index',
    name: 'E · Statement + Index',
    idea: 'The dotted mark and a big statement, then the work as numbered rows.',
    dial: { system: 30, layout: 65 },
    href: '/_lab/home/v2s-index/',
    round: 6,
  },
  // Versions of E (2026-12-08): Nahuel liked E most and asked to see it
  // varied. Same mark, statement and rows; one thing changes in each.
  {
    id: 'v2e-side',
    name: 'E1 · Side by side',
    idea: 'The mark beside the statement, so the work starts higher.',
    dial: { system: 30, layout: 60 },
    href: '/_lab/home/v2e-side/',
    round: 6,
  },
  {
    id: 'v2e-push',
    name: 'E2 · Push-down',
    idea: 'Each row opens down to show its reel; the rows below move with it.',
    dial: { system: 30, layout: 65 },
    href: '/_lab/home/v2e-push/',
    round: 6,
  },
  {
    id: 'v2e-big',
    name: 'E3 · Big type',
    idea: 'Project names at display size; the whole row fills yellow.',
    dial: { system: 45, layout: 65 },
    href: '/_lab/home/v2e-big/',
    round: 6,
  },
  {
    id: 'v2e-split',
    name: 'E4 · Split',
    idea: 'The mark and statement hold still on the left; the work scrolls on the right.',
    dial: { system: 30, layout: 75 },
    href: '/_lab/home/v2e-split/',
    round: 6,
  },
  {
    id: 'v2s-stack',
    name: 'G · Statement + Stack',
    idea: 'The dotted mark and a big statement, then one big project per row.',
    dial: { system: 20, layout: 55 },
    href: '/_lab/home/v2s-stack/',
    round: 6,
  },
  // Round 6 (2026-12-08): the Work page becomes the homepage. Each opens
  // with the ND mark large, the name and line, then the work.
  {
    id: 'v2-grid',
    name: 'A · Grid',
    idea: 'A Swiss grid with its thick rules drawn: the mark and name in cells, every project a cell, its bar filling yellow when pointed at.',
    dial: { system: 45, layout: 70 },
    href: '/_lab/home/v2-grid/',
    round: 6,
  },
  {
    id: 'v2-index',
    name: 'B · Index',
    idea: 'Tech minimal: the projects as numbered rows on hairlines, the frame floating beside the cursor.',
    dial: { system: 25, layout: 60 },
    href: '/_lab/home/v2-index/',
    round: 6,
  },
  {
    id: 'v2-stack',
    name: 'C · Stack',
    idea: 'Calm and roomy: the mark at its largest, then one big project per row.',
    dial: { system: 15, layout: 50 },
    href: '/_lab/home/v2-stack/',
    round: 6,
  },
  {
    id: 'v2-orbit',
    name: 'D · Orbit',
    idea: "Today's /work, floating projects and (Index), under the new opening.",
    dial: { system: 5, layout: 20 },
    href: '/_lab/home/v2-orbit/',
    round: 6,
  },
  {
    id: 'steps-branch',
    name: 'Steps: branch',
    idea: 'The thread sends a short elbow into each step, nothing rejoining, so the descriptions read clean.',
    dial: { system: 10, layout: 10 },
    href: '/_lab/home/steps-branch/',
    round: 5,
  },
  {
    id: 'steps-reveal',
    name: 'Steps: reveal',
    idea: 'The full tree on the titles alone; each step opens to its description.',
    dial: { system: 10, layout: 15 },
    href: '/_lab/home/steps-reveal/',
    round: 5,
  },
  {
    id: 'steps-columns',
    name: 'Steps: columns',
    idea: 'The five steps side by side, lines fanning from a point above and gathering below.',
    dial: { system: 10, layout: 25 },
    href: '/_lab/home/steps-columns/',
    round: 5,
  },
  {
    id: 'lines-thread',
    name: 'Lines: the thread',
    idea: 'One line down the gutter between me and the work, drawing as you scroll, a mark at each section, ending in an arrow at the meadow path.',
    dial: { system: 10, layout: 15 },
    href: '/_lab/home/lines-thread/',
    round: 4,
  },
  {
    id: 'lines-tree',
    name: 'Lines: the tree',
    idea: 'In About me, lines branch out of one point to each step and come back together as the section scrolls in.',
    dial: { system: 10, layout: 10 },
    href: '/_lab/home/lines-tree/',
    round: 4,
  },
  {
    id: 'lines-connector',
    name: 'Lines: the connector',
    idea: 'A line from my photo to whatever you are reading, bending to the section or card nearest the middle of the screen.',
    dial: { system: 10, layout: 20 },
    href: '/_lab/home/lines-connector/',
    round: 4,
  },
  {
    id: 'split-lead',
    name: 'Split, vers1ons first',
    idea: 'Split as the base, with vers1ons leading the work and bigger than the rest, a compact row for me on a phone, and a description that starts with the people I build for.',
    dial: { system: 10, layout: 70 },
    href: '/_lab/home/split-lead/',
    round: 3,
  },
  {
    id: 'combined',
    name: 'Work first, combined',
    idea: 'Work first as the base, with vers1ons leading the work with all its numbers and parts (from Lead project) and the short list of how I think (from Split).',
    dial: { system: 10, layout: 60 },
    href: '/_lab/home/combined/',
    round: 2,
  },
  {
    id: 'work-first',
    name: 'Work first',
    idea: 'One sentence about you with the work peeking up from the first screen, then big cards that show the product.',
    dial: { system: 10, layout: 60 },
    href: '/_lab/home/work-first/',
    round: 1,
  },
  {
    id: 'lead-project',
    name: 'Lead project',
    idea: 'vers1ons as a big feature with all its numbers and parts, the rest as a compact list.',
    dial: { system: 10, layout: 55 },
    href: '/_lab/home/lead-project/',
    round: 1,
  },
  {
    id: 'split',
    name: 'Split',
    idea: 'You on the left the whole time, the work and experience scrolling on the right.',
    dial: { system: 10, layout: 75 },
    href: '/_lab/home/split/',
    round: 1,
  },
];
