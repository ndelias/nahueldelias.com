#!/usr/bin/env node
// Screenshots of the site, always over HTTP (never file://), against its
// committed baselines, a gate. The baselines (tests/screens/) are the built
// pages themselves, captured in CI: /work in both views, case study pages
// full length, and /motion. Any change to how a page renders has to show up
// as a changed baseline in the PR diff.
//
//   node scripts/screens.mjs site [outDir]
//     Captures the built pages (dist/) into outDir (default .screens/site).
//   node scripts/screens.mjs check [outDir]
//     Captures, then compares each shot with its baseline. A pixel counts
//     only when a channel moves by more than 2 levels, and up to 16 may
//     (SITE_CHANNEL, SITE_TOLERANCE below). Exits 1 past that, or when a
//     shot has no baseline yet. Diff images go next to the captures.
//   npm run screens:update
//     Regenerates the baselines from CI (scripts/screens-update.mjs).
//
// All at 1x. (A comparison with the original design mocks in docs/design/
// ran here as a PR report until 2026-12-08. The site had moved on from the
// mocks on purpose, so it measured nothing useful; it's in git history.)

import { mkdir, readFile, writeFile, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launch, serve, DETERMINISTIC } from './lib/browser.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const SITE_BASELINES = join(ROOT, 'tests/screens');
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
// The site gate: all but exact. Chrome on CI draws a pixel or two a level
// off from run to run (the strip's tilted cards), so a pixel counts only
// when a channel moves by more than 2 levels, and up to 16 may. Anything
// real (layout, text, images) moves far more than that.
const SITE_CHANNEL = 2; // levels per channel
const SITE_TOLERANCE = 16; // pixels
// The site's committed baselines. `view` is /work's view to show (the
// home-* names are from when it was the homepage);
// `next` presses Next that many times first.
const SITE = [
  { name: 'home-index-1440-light', viewport: DESKTOP, colorScheme: 'light', view: 'index' },
  { name: 'home-index-1440-dark', viewport: DESKTOP, colorScheme: 'dark', view: 'index' },
  { name: 'home-index-390-light', viewport: PHONE, colorScheme: 'light', view: 'index' },
  { name: 'home-index-390-dark', viewport: PHONE, colorScheme: 'dark', view: 'index' },
  // W01 focused, at rest, on its poster: its montage never loads (shoot()).
  { name: 'home-strip-1440-light', viewport: DESKTOP, colorScheme: 'light', view: 'strip' },
  { name: 'home-strip-1440-dark', viewport: DESKTOP, colorScheme: 'dark', view: 'strip' },
  { name: 'home-strip-390-light', viewport: PHONE, colorScheme: 'light', view: 'strip' },
  { name: 'home-strip-390-dark', viewport: PHONE, colorScheme: 'dark', view: 'strip' },
  // Case studies, full length.
  { name: 'hub-1440-light', viewport: DESKTOP, colorScheme: 'light', path: '/work/vers1ons/' },
  { name: 'hub-1440-dark', viewport: DESKTOP, colorScheme: 'dark', path: '/work/vers1ons/' },
  { name: 'hub-390-light', viewport: PHONE, colorScheme: 'light', path: '/work/vers1ons/' },
  { name: 'hub-390-dark', viewport: PHONE, colorScheme: 'dark', path: '/work/vers1ons/' },
  { name: 'part-1440-light', viewport: DESKTOP, colorScheme: 'light', path: '/work/vers1ons/distribution/' },
  { name: 'part-1440-dark', viewport: DESKTOP, colorScheme: 'dark', path: '/work/vers1ons/distribution/' },
  { name: 'part-390-light', viewport: PHONE, colorScheme: 'light', path: '/work/vers1ons/distribution/' },
  { name: 'part-390-dark', viewport: PHONE, colorScheme: 'dark', path: '/work/vers1ons/distribution/' },
  // /motion, under reduced motion: the globe holds still and shows each
  // tile's still, no recordings, so the shot is the same every run. One
  // screen, not full length: the globe is a viewport tall, so growing the
  // viewport to the page would grow the page with it.
  { name: 'motion-1440-light', viewport: DESKTOP, colorScheme: 'light', path: '/motion/', reducedMotion: 'reduce', oneScreen: true },
  { name: 'motion-1440-dark', viewport: DESKTOP, colorScheme: 'dark', path: '/motion/', reducedMotion: 'reduce', oneScreen: true },
  { name: 'motion-390-light', viewport: PHONE, colorScheme: 'light', path: '/motion/', reducedMotion: 'reduce', oneScreen: true },
  { name: 'motion-390-dark', viewport: PHONE, colorScheme: 'dark', path: '/motion/', reducedMotion: 'reduce', oneScreen: true },
];

const [mode, ...rest] = process.argv.slice(2);
const outArg = rest.find((a) => !a.startsWith('--'));

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  // Strip transitions run up to ~0.65s.
  await page.waitForTimeout(1000);
}

// Full-length shots: load every lazy image first, or the shot has holes.
async function loadAll(page) {
  await page.evaluate(async () => {
    const imgs = [...document.images];
    for (const img of imgs) img.loading = 'eager';
    await Promise.all(imgs.map((img) => (img.complete ? null : img.decode().catch(() => {}))));
  });
}

/** Load a page in a fresh context and put it in the given state. */
async function shoot(browser, origin, { viewport, colorScheme, view, next = 0, path, reducedMotion = 'no-preference', oneScreen = false }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme, reducedMotion });
  // Every visit lands in light; dark is the toggle's choice, saved before
  // the page loads, as a returning visitor's would be.
  if (colorScheme === 'dark') await ctx.addInitScript(() => localStorage.setItem('theme', 'dark'));
  // Pages move on their own: the strip's focused frame and case studies'
  // recordings play, steps advance, comparisons rotate. A shot has to be the
  // same every run, so recordings never load anywhere (posters show) and
  // case studies' moving blocks are paused (from script, so no focus ring)
  // before anything is captured.
  await ctx.route('**/*.mp4', (route) => route.abort());
  const page = await ctx.newPage();
  // No path: the constellation, on /work (the homepage until About took /).
  await page.goto(`${origin}${path ?? '/work/'}`, { waitUntil: 'load' });
  if (path) {
    await page.waitForFunction(
      () =>
        (!document.querySelector('[data-steps]') || document.querySelector('[data-steps].is-live')) &&
        (!document.querySelector('.comparisons') || document.querySelector('.comparisons .bar .pause')),
    );
    await page.evaluate(() => {
      document.querySelector('[data-steps-pause]')?.click();
      document.querySelector('.comparisons .bar .pause')?.click();
    });
    // No transitions either: a layer mid-fade (even at opacity 0) rasterizes
    // what's under it a pixel differently from run to run.
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
  }
  // The strip's covers beckon (a ring breathing out from each edge) from
  // 1.2s after load. That's about when a shot is taken, so whether the
  // ring's first frame is in it varied from run to run. Hold it at its
  // start, the state before it begins.
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a.animationName?.includes('beckon')) {
        a.pause();
        a.currentTime = 0;
      }
    }
  });
  // The strip's other posters swap in from data-srcset once the first has
  // painted, then load and decode on their own time. A shot taken before or
  // after that caught a poster at a different stage (a pixel or two a level
  // off). Wait for the swap, then for every image to be decoded.
  await page
    .waitForFunction(() => !document.querySelector('[data-orbit] [data-src], [data-orbit] [data-srcset]'), null, { timeout: 10_000 })
    .catch(() => {});
  await loadAll(page);
  await settle(page);
  if (path) {
    await loadAll(page);
    await settle(page);
  }
  if (path && !oneScreen) {
    // Full length by growing the viewport to the page, not fullPage: Chrome's
    // beyond-viewport capture fires a scroll on inner scrollers (the part
    // page's sibling strip jumps from where its script put it).
    // Deferred blocks (content-visibility: auto) take their real height only
    // once rendered, and the frame is at least a viewport tall, so the
    // page's scrollHeight can't be trusted here. Render everything in one
    // tall viewport, measure where the content ends (main's box includes
    // the room for the footer row), then size the viewport to that.
    await page.setViewportSize({ width: viewport.width, height: 20_000 });
    await settle(page);
    const height = await page.evaluate(() =>
      Math.round(
        Math.max(
          ...[...document.querySelector('.frame').children]
            .filter((el) => getComputedStyle(el).position !== 'absolute')
            .map((el) => el.getBoundingClientRect().bottom + scrollY),
        ),
      ),
    );
    await page.setViewportSize({ width: viewport.width, height });
    await settle(page);
  }
  if (path) {
    // /motion's globe places its tiles from its script and gives each its
    // still after load; the colour round each is read off it when idle.
    await page
      .waitForFunction(
        () => !document.querySelector('[data-globe]') || [...document.querySelectorAll('[data-tile]')].every((t) => t.style.transform && t.querySelector('.media').getAttribute('src') && t.querySelector('.media').complete),
        null,
        { timeout: 15_000 },
      )
      .catch(() => {});
    await settle(page);
    const png = await page.screenshot();
    await ctx.close();
    return png;
  }
  // Clicked from script, not the mouse: no hover or focus ring in the shot.
  const ok = await page.evaluate(
    ([view, next]) => {
      const toggle = document.querySelector('[data-view-toggle]');
      const visible = (el) => el && el.checkVisibility();
      if (visible(toggle) && toggle.dataset.view !== view) toggle.click();
      if (next) {
        const button = document.querySelector('[data-strip-next]');
        if (!visible(button)) return false;
        for (let i = 0; i < next; i++) button.click();
      }
      // Without a visible toggle the page only has the Index view.
      return view === 'index' || visible(toggle);
    },
    [view, next],
  );
  if (!ok) throw new Error(`The page has no ${view} view with ${next} Next presses at ${viewport.width}px`);
  await settle(page);
  // The covers' beckoning ring loops; held at its start (no ring), the shot
  // is the same every run.
  const png = await page.screenshot({ animations: 'disabled' });
  await ctx.close();
  return png;
}

// Runs in the page: compares two PNGs (base64) and returns the count of
// differing pixels and a diff image (differences red, the rest dimmed).
async function diffInPage([a, b, channel]) {
  const load = async (d) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + d;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    return x.getImageData(0, 0, img.width, img.height);
  };
  const A = await load(a), B = await load(b);
  if (A.width !== B.width || A.height !== B.height) return { error: `size ${A.width}×${A.height} vs ${B.width}×${B.height}` };
  const out = new ImageData(A.width, A.height);
  let differ = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    const bad = d > channel;
    if (bad) differ++;
    out.data[i] = bad ? 255 : B.data[i] * 0.3;
    out.data[i + 1] = bad ? 0 : B.data[i + 1] * 0.3;
    out.data[i + 2] = bad ? 0 : B.data[i + 2] * 0.3;
    out.data[i + 3] = 255;
  }
  const c = new OffscreenCanvas(A.width, A.height);
  c.getContext('2d').putImageData(out, 0, 0);
  const bytes = new Uint8Array(await (await c.convertToBlob()).arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { differ, total: A.width * A.height, png: btoa(bin) };
}

const pct = (n, of) => (of ? (n / of) * 100 : 0).toFixed(2) + '%';

async function summary(title, text) {
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### ${title}\n\n${text}\n`);
}

/** Capture every site shot into `out`. Returns [{ name, png }]. */
async function captureSite(browser, out) {
  await mkdir(out, { recursive: true });
  const server = await serve(join(ROOT, 'dist'));
  const shots = [];
  try {
    for (const shot of SITE) {
      const png = await shoot(browser, server.origin, shot);
      await writeFile(join(out, `${shot.name}.png`), png);
      shots.push({ name: shot.name, png });
      console.log(`captured ${shot.name}.png`);
    }
  } finally {
    await server.close();
  }
  return shots;
}

const browser = await launch(DETERMINISTIC);
try {
  if (mode === 'site') {
    await captureSite(browser, resolve(outArg ?? join(ROOT, '.screens/site')));
  } else if (mode === 'check') {
    const out = resolve(outArg ?? join(ROOT, '.screens/site'));
    const shots = await captureSite(browser, out);
    const differ = await browser.newPage();
    const lines = [];
    let fail = false;
    for (const { name, png } of shots) {
      const file = join(SITE_BASELINES, `${name}.png`);
      if (!existsSync(file)) {
        fail = true;
        lines.push(`MISSING ${name}: no baseline in tests/screens/`);
        continue;
      }
      const r = await differ.evaluate(diffInPage, [png.toString('base64'), (await readFile(file)).toString('base64'), SITE_CHANNEL]);
      if (r.error) {
        fail = true;
        lines.push(`OVER    ${name}: ${r.error}`);
        continue;
      }
      await writeFile(join(out, `${name}.diff.png`), Buffer.from(r.png, 'base64'));
      const ok = r.differ <= SITE_TOLERANCE;
      fail ||= !ok;
      lines.push(`${ok ? 'same   ' : 'DIFFERS'} ${name}: ${r.differ} px differ (${pct(r.differ, r.total)})`);
    }
    if (fail) lines.push('', 'The page renders differently from its committed baselines. If the change is intended, run `npm run screens:update` and commit tests/screens/.');
    console.log(lines.join('\n'));
    await summary('Screens vs site baselines', '```\n' + lines.join('\n') + '\n```');
    if (fail) process.exitCode = 1;
  } else {
    console.error('Usage: node scripts/screens.mjs site|check [outDir]');
    process.exitCode = 2;
  }
} finally {
  await browser.close();
}
