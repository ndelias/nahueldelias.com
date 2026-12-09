# nahueldelias.com

Product engineering portfolio for Nahuel. The site is itself a portfolio piece:
read as evidence of craft, performance sense and taste.

- Full spec: docs/brief.md (sections referenced as §N below)
- Original design reference: docs/design/reference/home.html opens
  standalone in any browser (URL options in reference/README.md), with
  screenshots of it in docs/design/reference/screens/. The
  docs/design/*.dc.html files are the canvas sources and hold the exact
  values in their script blocks. All of these are fixed-1440px design mocks
  the site has since moved on from on purpose. Nothing checks the site
  against them any more (retired 2026-12-08).

## Stack
- Astro + MDX, content collections, deployed on Vercel.
- Styling: CSS custom properties for all tokens. No CSS framework unless asked.
- Interactivity: small vanilla TypeScript islands. React only for an island that
  clearly earns it (e.g. a chart in /data), never on `/`.

## Hard rules
- Budgets are CI gates and must fail the build (§6):
  JS on `/` < 100KB compressed (checked on every page) · LCP < 1.5s
  (mobile, throttled 4G) · CLS < 0.05 · Lighthouse ≥ 95 in all four
  categories · WCAG AA contrast. Lighthouse audits every indexable page in
  dist/ (found, not listed), median of 5 runs, split across three CI jobs.
- HTML size is reported, not gated (scripts/check-html.mjs, since
  2026-12-07: Nahuel decided a second round trip is fine). It prints each
  page's gzip and Brotli q3 size (what Vercel sends; its level can't be
  changed and it ignores precompressed files) and marks pages past one TCP
  round trip (~14.4KB on the wire), which costs ~150ms of mobile LCP. The
  LCP gate is what holds the line. Still keep below-the-fold styles in
  src/styles/deferred.css and behaviours in src/scripts/ (loaded after the
  first paint by DeferredStyles/AfterLoad).
- Image budgets (scripts/check-posters.mjs), AVIF: posters 40KB 1x / 80KB
  2x; other images (homepage cards, About's photos) and case study heroes
  60KB up to 1344w / 120KB at 2688w.
- Content schema rules must fail the build, not warn (§3):
  at most two `weight: 1` entries; `decision` required when weight ≤ 2;
  `hypothesis` required for section `data`; status badge rendered automatically.
- Sections render only when they have entries. No empty states, no "coming soon".
- Fonts: Instrument Sans 400/500 + DM Mono 400. Self-hosted, Latin subset
  (narrowed by scripts/subset-fonts.py to keep / inside the LCP budget),
  font-display: swap, preloaded. No other families. One exception, approved
  by Nahuel: Libre Caslon Text italic for the cheetah's name on
  /motion/cheetah/ only, self-hosted and cut down to its letters.
- Symbols (← → ↗ ●) are not in the subset font files. Draw them as inline SVG
  (currentColor, sized to the text) rather than relying on a fallback font.
  The reference mock uses the system fallback; don't copy that.
- Respect prefers-reduced-motion everywhere. Visible focus states everywhere.
- No preloaders, no page transitions that delay content, no autoplaying sound.
  One exception, Nahuel's call (2026-12-08): the ND intro (Intro.astro), a
  ~3s full-screen animation of the mark. It plays once per visit (first
  page, sessionStorage), never with reduced motion or in automated
  browsers, is skipped by any tap, key, or wheel, and covers the page
  without delaying it: the page loads and paints underneath. Keep it that
  way; don't add others.
- Ask before adding any dependency. Say what it's for and what it costs in KB.
- The sitemap (when added) excludes /_tokens and any fixture entries.

## Tokens (light / dark)
bg #F2F1ED / #161513 · surface #E8E6E0 / #211F1C · line #D3D0C8 / #34312C
muted #67645E / #9A968E · ink #1B1A18 / #EDEBE6 · accent #2447F0 / #7D93FF
Accent is only for links, focus rings and the Concept badge.
The ND mark is ink only. The Bauhaus colours are --yellow (#F6C800, both
themes), --art-red (#D4452C / #E2563C) and --art-blue (#1F4C9E / #3A68C4):
blocks, shapes, rules and pixels of colour (the phone menu's current page,
hover rules, the Works view switch, About's duotones), never body text.
Easing for page motion: cubic-bezier(0.2, 0.7, 0.2, 1). Springy pieces
(the Works view switch, the photo's tilt) use cubic-bezier(0.34, 1.45,
0.5, 1).

## Working agreement
- One §9 step per session. Plan first, list files you'll touch.
- After each working step: run the build and CI checks locally, commit with a
  clear message, and add a dated MDX entry in src/content/log/.
- Verify UI with Playwright screenshots, not by eye. They load pages over
  HTTP (a local static server), never file://.
- The site's own screenshots in tests/screens/ are a CI gate, all but exact:
  a pixel counts only when a channel moves by more than 2 levels, and up to
  16 may (Chrome on CI draws a pixel or two a level off from run to run).
  When a render change is intended, push, run `npm run screens:update` and commit
  the new baselines with the change.
- Chrome is pinned. The screens, dist-tests and Lighthouse jobs run Chrome
  for Testing at the exact version in `.chrome-version` (installed by
  .github/actions/chrome, which fails if the binary reports anything else),
  on `ubuntu-24.04`. GitHub doesn't allow pinning the image build under that
  label; each job logs it ("Image: … Version: …") and the Chrome version
  goes in the job summary. To bump Chrome: edit `.chrome-version` → push →
  `npm run screens:update` → review the baseline diff → commit the version
  and baselines together.
- Never commit placeholder copy as if it were real: bracketed text like
  [Tagline] stays bracketed until Nahuel supplies it.
- The site ships only real entries (src/content/). Fixture entries live in
  tests/fixtures/content/ and join only `npm run build:fixtures`
  (FIXTURES=1, into dist-fixtures/), which the browser tests in tests/dist/
  run against so the homepage row has several projects. single.test.mjs
  checks the shipped dist/. A new real project goes in src/content/.
