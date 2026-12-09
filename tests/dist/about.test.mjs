// /about, in Chrome against the shipped build (dist/): Nahuel's name, his
// photos, the line over three bars of colour, then about him, where to start
// (vers1ons and Vera), how he thinks about product, experience, education,
// and Get in touch. Readable without JS; the photos change on a click, at
// once under reduced motion. It closes on its own links: no site footer.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launch, serve } from '../../scripts/lib/browser.mjs';

const DIST = join(resolve(import.meta.dirname, '../..'), 'dist');

let server;
let browser;
before(async () => {
  assert.ok(existsSync(join(DIST, 'about/index.html')), 'No dist/about/. Run `npm run build` first.');
  server = await serve(DIST);
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function open(options = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  const page = await ctx.newPage();
  await page.goto(server.origin + '/about/', { waitUntil: 'load' });
  return { ctx, page };
}
// The behaviours load after the first paint (src/scripts/about.ts); the
// first thing they do is load the photos held back until then.
const ready = (page) => page.waitForFunction(() => !document.querySelector('[data-portrait] img[data-src]'));

test('without JS: the name, the first photo, and every section read plainly; Get in touch emails him', async () => {
  const { ctx, page } = await open({ javaScriptEnabled: false });
  const state = await page.evaluate(() => ({
    h1: document.querySelector('h1').getAttribute('aria-label'),
    held: document.querySelectorAll('[data-portrait] img[data-src]:not([src])').length,
    photo: (() => {
      const on = document.querySelector('[data-portrait] .shot.on');
      return on && getComputedStyle(on).opacity === '1' && on.checkVisibility();
    })(),
    bars: document.querySelectorAll('.ab .bars i').length,
    sections: [...document.querySelectorAll('.ab h2')].map((h) => h.textContent.trim()),
    start: [...document.querySelectorAll('.ab .pick')].map((a) => [a.querySelector('.t').textContent.trim(), a.getAttribute('href')]),
    steps: document.querySelectorAll('.ab .steps > li').length,
    close: document.querySelector('.ab .close a.big').getAttribute('href'),
    footer: !!document.querySelector('footer.site-foot'),
  }));
  assert.deepEqual(state, {
    h1: "Nahuel D'Elias",
    held: 4,
    photo: true,
    bars: 3,
    sections: ['About me', 'Start with', 'How I think about product', 'Experience', 'Education'],
    start: [
      ['vers1ons', '/work/vers1ons/'],
      ['Vera', '/work/vera/'],
    ],
    steps: 5,
    close: 'mailto:njdelias@gmail.com',
    footer: false,
  });
  await ctx.close();
});

test('a click on the photo shows the next one, and the colour follows it', async () => {
  const { ctx, page } = await open({ reducedMotion: 'reduce' });
  await ready(page);
  const state = () => page.evaluate(() => ({ alt: document.querySelector('[data-portrait] .shot.on').alt, tone: document.querySelector('[data-portrait]').dataset.tone }));
  const first = await state();
  await page.click('[data-portrait] .frame');
  const next = await state();
  assert.notEqual(next.alt, first.alt, 'the photo did not change');
  assert.notEqual(next.tone, first.tone, 'the colour did not follow');
  await ctx.close();
});

test('the name in pixels: hidden until the pointer first comes (out of the largest paint), then a circle at the pointer', async () => {
  const { ctx, page } = await open();
  const ghosts = () => page.evaluate(() => [...document.querySelectorAll('h1.name .ghost')].map((g) => getComputedStyle(g).visibility));
  assert.deepEqual(await ghosts(), ['hidden', 'hidden']);
  await ready(page);
  const box = await page.locator('h1.name').boundingBox();
  await page.mouse.move(box.x + box.width / 3, box.y + box.height / 2);
  assert.deepEqual(await ghosts(), ['visible', 'visible']);
  await page.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector('h1.name')).getPropertyValue('--px-r')) > 100);
  await ctx.close();
});

test('the resume opens in a new tab; it is served as a PDF', async () => {
  const { ctx, page } = await open();
  const links = await page.evaluate(() => [...document.querySelectorAll('.ab a[href$=".pdf"]')].map((a) => a.target));
  assert.ok(links.length >= 1 && links.every((t) => t === '_blank'), `resume links: ${links}`);
  const res = await page.request.get(server.origin + '/nahuel-delias-resume.pdf');
  assert.equal(res.status(), 200);
  assert.equal((await res.body()).subarray(0, 5).toString(), '%PDF-');
  await ctx.close();
});

test('phone: nothing off the side', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await ctx.close();
});

test('phone: a finger held on the name and dragged breaks it into pixels; the fine print is one line ending in "Email"', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ready(page);
  await page.waitForFunction(() => document.querySelector('h1.name.touch'));
  // The photo frame stays a cursor's only, so a thumb can scroll past it.
  assert.equal(await page.evaluate(() => document.querySelector('.frame[data-pxt]').classList.contains('touch')), false);
  const b = await page.locator('h1.name').boundingBox();
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', b.x + 20, b.y + 30);
  await touch('touchMove', b.x + 80, b.y + 40);
  const held = await page.evaluate(() => {
    const n = document.querySelector('h1.name');
    return { hot: n.classList.contains('hot'), x: n.style.getPropertyValue('--x'), ghosts: [...n.querySelectorAll('.ghost')].map((g) => getComputedStyle(g).visibility) };
  });
  assert.deepEqual(held, { hot: true, x: '80px', ghosts: ['visible', 'visible'] });
  await touch('touchEnd');
  await page.waitForFunction(() => !document.querySelector('h1.name').classList.contains('hot'));
  const fine = await page.evaluate(() => {
    const f = document.querySelector('.close .fine');
    const [a, b] = [...f.children].map((c) => c.getBoundingClientRect());
    return { oneLine: Math.abs(a.top - b.top) < 2, text: [...f.querySelectorAll('a span')].find((s) => getComputedStyle(s).display !== 'none').textContent };
  });
  assert.deepEqual(fine, { oneLine: true, text: 'Email' });
  await ctx.close();
});
