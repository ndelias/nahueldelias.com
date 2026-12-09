// The homepage's behaviours (src/pages/index.astro), loaded after the first
// paint: the cards' frames come in (held back so the line's font has the
// connection to itself), and a card plays its project's reel while pointed
// at or focused; the ND and "Get in touch" break into pixels at the
// pointer.
import { later, reels } from './cards';
import { pixelText } from './pixel-text';

later();
reels();
pixelText();
