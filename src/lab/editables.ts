// What the editor can change on each layout, by layout id: sections to
// reorder, sliders, and text marked data-edit (src/lib/layout-settings.ts).
// The live pages in the lab aren't wired to it; a new round's layouts add
// themselves here.
import type { Editable } from '../lib/layout-settings';

export const EDITABLES: Record<string, Editable> = {};
