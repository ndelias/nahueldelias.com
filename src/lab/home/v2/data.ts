// Round 6 (2026-12-08): the Work page as the homepage. Every layout opens
// with the ND mark large, Nahuel's name and his one line, then the work.
// The words are the live homepage's (the Description in split-lead.ts, or
// what's saved over it), so a layout changes only how they're shown.
import { EDITABLES } from '../../editables';
import { settingsFor } from '../../../lib/layout-settings';
import { cardImpact, stillOf } from '../../../lib/entries';
import { work } from '../../../lib/home';

export const NAME = "Nahuel D'Elias";
export const ROLE = 'Product engineer';
export const LINE = settingsFor('split-lead', EDITABLES['split-lead']).text.line;

// F6 · Cards (2026-12-08): under each title, what the project is and what
// Nahuel did on it. Categories and lists as he set them on 2026-12-08. Disciplines
// use the site's own set (DISCIPLINES in lib/model.ts): vers1ons from the
// parts' led lists (all four between them), Vera solo, Cadence and Bespoke
// from their roles, Product added to Cadence at his word.
export const META: Record<string, { category: string; did: string[] }> = {
  vers1ons: { category: 'Music licensing marketplace', did: ['Product', 'Design', 'Frontend', 'Backend'] },
  vera: { category: 'Developer tool', did: ['Product', 'Design', 'Frontend', 'Backend'] },
  cadence: { category: 'Daily game', did: ['Product', 'Design', 'Frontend'] },
  bespoke: { category: 'Artisan marketplace', did: ['Product', 'Design'] },
};

export const projects = () =>
  work().map(({ entry, href, kicker }, i) => ({
    meta: META[entry.id.split('/').pop() ?? ''] ?? META[entry.data.title.toLowerCase()],
    status: entry.data.status,
    entry,
    href,
    kicker,
    n: String(i + 1).padStart(2, '0'),
    title: entry.data.title,
    tagline: entry.data.tagline,
    still: stillOf(entry),
    reel: entry.data.video,
    impact: cardImpact(entry),
  }));
