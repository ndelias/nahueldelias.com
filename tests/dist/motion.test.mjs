// /motion, in Chrome against the shipped build (dist/): the globe of
// pieces, its tiles and their pages, picking and opening a tile, with and
// without reduced motion, and without JS. Each piece's own page
// (/motion/<id>/) loads and runs without errors.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { launch, serve } from '../../scripts/lib/browser.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const DIST = join(ROOT, 'dist');
const DESKTOP = { width: 1440, height: 900 };

let server;
let browser;
let ids;
before(async () => {
  assert.ok(existsSync(join(DIST, 'motion/index.html')), 'No dist/motion/. Run `npm run build` first.');
  const html = await readFile(join(DIST, 'motion/index.html'), 'utf8');
  ids = [...html.matchAll(/<li [^>]*data-id="([^"]+)"/g)].map((m) => m[1]);
  server = await serve(DIST);
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function open(options = {}) {
  const ctx = await browser.newContext({ viewport: DESKTOP, ...options });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(server.origin + '/motion/', { waitUntil: 'load' });
  return { ctx, page, errors };
}
// Where each tile is: its transform, which globe.ts sets every frame.
const places = (page) => page.$$eval('[data-tile]', (els) => els.map((e) => e.style.transform));

test('every piece is a tile with a still, a recording, and its own page; Motion in the nav', async () => {
  const html = await readFile(join(DIST, 'motion/index.html'), 'utf8');
  assert.ok(ids.length >= 1, 'no tiles');
  assert.equal(new Set(ids).size, ids.length, 'a piece is listed twice');
  for (const id of ids) {
    const tile = html.match(new RegExp(`<li [^>]*data-id="${id}"[^]*?</li>`))[0];
    assert.match(tile, new RegExp(`<a href="/motion/${id}/" aria-label="[^"]+"`), `${id}: no named link to its page`);
    assert.match(tile, /data-still="[^"]+\.avif"/, `${id}: no still`);
    assert.match(tile, /data-video="[^"]+\.mp4"/, `${id}: no recording`);
    assert.doesNotMatch(tile, /<video/, `${id}: a video element before it plays`);
    assert.doesNotMatch(tile, / src="[^"]+\.mp4"/, `${id}: the recording loads before it's due`);
    const own = await readFile(join(DIST, `motion/${id}/index.html`), 'utf8');
    assert.match(own, /<meta name="robots" content="noindex"/, `${id}: its page is indexed`);
  }
  assert.doesNotMatch(html, /name="robots"/, 'the globe is noindexed');
  for (const page of ['index.html', 'about/index.html', 'motion/index.html', 'work/vers1ons/index.html']) {
    assert.match(await readFile(join(DIST, page), 'utf8'), /<a href="\/motion"/, `no Motion link on ${page}`);
  }
  assert.ok(!existsSync(join(DIST, 'motion/2')), 'the old sheet’s second page is still built');
});

test('the globe turns on its own and plays the tiles across the front', async () => {
  const { ctx, page, errors } = await open();
  await page.waitForFunction(() => document.querySelectorAll('[data-tile]').length > 12 && !!document.querySelector('[data-tile]').style.transform);
  const first = await places(page);
  await page.waitForTimeout(800);
  assert.notDeepEqual(await places(page), first, 'the globe holds still');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-tile] video')].some((v) => !v.paused), null, { timeout: 5000 });
  // Only the copies of a piece the globe repeats are hidden from the tab order.
  const named = await page.$$eval('[data-tile]:not([aria-hidden]) a', (as) => as.map((a) => a.getAttribute('href')));
  assert.deepEqual(named.sort(), ids.map((id) => `/motion/${id}/`).sort(), 'each piece once in the tab order');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a click picks a tile, the next opens the piece live; Esc closes it', async () => {
  const { ctx, page, errors } = await open();
  await page.waitForFunction(() => !!document.querySelector('[data-tile]').style.transform);
  // The tile nearest the middle, the biggest.
  const box = async () =>
    page.$$eval('[data-tile]', (els) => {
      const vis = els.filter((e) => e.style.visibility !== 'hidden').map((e) => ({ e, r: e.getBoundingClientRect() }));
      const { e, r } = vis.sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height)[0];
      return { id: e.dataset.id, x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
  const t = await box();
  await page.mouse.click(t.x, t.y);
  await page.waitForSelector(`[data-tile].picked[data-id="${t.id}"]`);
  await page.waitForTimeout(600); // it turns to the middle
  const picked = await page.$eval('[data-tile].picked', (e) => {
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(picked.x, picked.y);
  await page.waitForSelector('[data-open][open]');
  assert.equal(await page.getAttribute('[data-frame]', 'src'), `/motion/${t.id}/`);
  assert.ok(await page.getAttribute('[data-frame]', 'title'), 'the frame has no name');
  assert.equal(page.url(), server.origin + '/motion/', 'the page changed');
  const frame = page.frame({ url: new RegExp(`/motion/${t.id}/$`) });
  await frame.waitForSelector(`[data-art="${t.id}"]`);
  // Esc closes it even after a click in the piece, with focus in its frame.
  await frame.focus('body');
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-open]:not([open])', { state: 'attached' });
  // The piece stops: its frame is emptied (on the dialog's close event, a task later).
  await page.waitForFunction(() => !document.querySelector('[data-frame]').hasAttribute('src'), null, { timeout: 2000 });
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('reduced motion: the globe holds still and no recording loads; dragging still turns it', async () => {
  const { ctx, page, errors } = await open({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !!document.querySelector('[data-tile]').style.transform);
  const first = await places(page);
  await page.waitForTimeout(800);
  assert.deepEqual(await places(page), first, 'the globe drifts under reduced motion');
  assert.equal(await page.$$eval('[data-tile] video[src]', (v) => v.length), 0, 'a recording loaded');
  await page.mouse.move(400, 450);
  await page.mouse.down();
  await page.mouse.move(600, 450, { steps: 8 });
  await page.mouse.up();
  assert.notDeepEqual(await places(page), first, "dragging doesn't turn it");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('without JS: a plain grid of stills, each linking to its piece', async () => {
  const { ctx, page } = await open({ javaScriptEnabled: false });
  const tiles = await page.$$eval('[data-tile]', (els) => els.map((e) => ({ w: e.getBoundingClientRect().width, href: e.querySelector('a').getAttribute('href') })));
  assert.equal(tiles.length, ids.length);
  assert.ok(tiles.every((t) => t.w >= 200), 'the grid has no room');
  await ctx.close();
});

test("each piece's page runs without errors, with and without reduced motion", async () => {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const ctx = await browser.newContext({ viewport: { width: 640, height: 480 }, reducedMotion });
    const page = await ctx.newPage();
    for (const id of ids) {
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`${server.origin}/motion/${id}/`, { waitUntil: 'load' });
      await page.waitForTimeout(300);
      assert.deepEqual(errors, [], `${id} (${reducedMotion})`);
      page.removeAllListeners('pageerror');
    }
    await ctx.close();
  }
});

test('globe, touch: a finger pushed up takes the page to the footer and down brings it back; down at the top turns the globe', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(server.origin + '/motion/', { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('[data-tile]')?.style.transform);
  const cdp = await ctx.newCDPSession(page);
  const swipe = async (y0, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: y0 }] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: y0 + ((y1 - y0) * i) / 8 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const layout = () => page.evaluate(() => [...document.querySelectorAll('[data-tile]')].slice(0, 20).map((t) => t.style.transform).join());
  const before = await layout();
  await swipe(300, 600);
  assert.equal(await page.evaluate(() => scrollY), 0, 'a finger pulled down at the top scrolled the page');
  assert.notEqual(await layout(), before, 'a finger pulled down did not turn the globe');
  await swipe(600, 450);
  await page.waitForFunction(() => scrollY >= document.documentElement.scrollHeight - innerHeight - 1);
  await swipe(150, 300);
  await page.waitForFunction(() => scrollY === 0);
  await ctx.close();
});
