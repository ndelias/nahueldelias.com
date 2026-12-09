// The site footer's behaviour (Footer.astro), after the first paint: "Let's
// build something" breaks into pixels at the pointer, a new primary each
// visit (pixel-text.ts makes the copies then, so they cost no HTML).
import { pixelText } from './pixel-text';

pixelText();
