// The homepage (/), in Chrome against the shipped build (dist/): Works.
// The ND mark and Nahuel's line, then a card for every project in order,
// each to its page. Readable without JS (the grid, no view switch); with
// JS the switch changes the view, a card plays its reel while pointed
// at, and the ND breaks into pixels. It ends on Get in touch. /work
// forwards here; About has its own page (about.test.mjs).

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { launch, serve } from '../../scripts/lib/browser.mjs';

const DIST = join(resolve(import.meta.dirname, '../..'), 'dist');
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const ORDER = [
  ['vers1ons', '/work/vers1ons/'],
  ['Vera', '/work/vera/'],
  ['Cadence', '/work/cadence/'],
  ['Bespoke', '/studies/bespoke/'],
];

let server;
let browser;
before(async () => {
  assert.ok(existsSync(join(DIST, 'index.html')), 'No dist/. Run `npm run build` first.');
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
  await page.goto(server.origin + '/', { waitUntil: 'load' });
  return { ctx, page };
}

test('no placeholder copy; Work (/) and About (/about) in the nav on every page; /work lands here', async () => {
  const html = await readFile(join(DIST, 'index.html'), 'utf8');
  assert.ok(!/\[[A-Z][^\]]*\]/.test(html.replace(/<[^>]+>/g, ' ')), 'bracketed placeholder text on /');
  for (const page of ['index.html', 'about/index.html', 'work/vers1ons/index.html', 'studies/bespoke/index.html']) {
    const other = await readFile(join(DIST, page), 'utf8');
    assert.match(other, /<a href="\/"[^>]*>/, `no Work link on ${page}`);
    assert.match(other, /<a href="\/about"[^>]*>/, `no About link on ${page}`);
    assert.match(other, /<a class="name[^"]*"[^>]*href="\/"/, `the name doesn't lead home on ${page}`);
  }
  assert.match(html, /<a href="\/" aria-current="page"/, 'Work is not the current page on /');
  const redirect = await readFile(join(DIST, 'work/index.html'), 'utf8');
  assert.match(redirect, /http-equiv="refresh" content="0;url=\/"/);
});

test('without JS: the line, then every project in order, each to its page; the grid, no switch', async () => {
  const { ctx, page } = await open({ javaScriptEnabled: false });
  const state = await page.evaluate(() => ({
    h1: document.querySelector('h1').textContent.trim(),
    cards: [...document.querySelectorAll('.works a.card')].map((a) => [a.querySelector('.t').textContent.trim(), a.getAttribute('href')]),
    lines: [...document.querySelectorAll('.works a.card .tag')].every((t) => t.textContent.trim().length > 10),
    what: [...document.querySelectorAll('.works a.card .cat')].map((c) => c.textContent.trim()),
    view: document.querySelector('.works .g').dataset.view,
    switch: document.querySelector('.works .views').checkVisibility(),
  }));
  assert.match(state.h1, /^Nahuel D'Elias, product engineer\. I work closely with users and clients/);
  assert.deepEqual(state.cards, ORDER);
  assert.equal(state.lines, true, 'a card without its line');
  assert.deepEqual(state.what, ['Music licensing marketplace', 'Developer tool', 'Daily game', 'Artisan marketplace · Concept']);
  assert.equal(state.view, 'grid');
  assert.equal(state.switch, false, 'the switch shows without JS to run it');
  await ctx.close();
});

test('every card shows a frame of its product; two to a row on a desktop, the same size', async () => {
  const { ctx, page } = await open();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForFunction(() => [...document.querySelectorAll('.works .shot img')].every((i) => i.complete && i.naturalWidth));
  const state = await page.evaluate(() => {
    const r = [...document.querySelectorAll('.works a.card')].map((a) => a.getBoundingClientRect());
    return {
      stills: [...document.querySelectorAll('.works .shot img')].map((i) => /\/still\./.test(i.currentSrc)),
      rows: new Set(r.map((x) => Math.round(x.top))).size,
      sameWidth: r.every((x) => Math.abs(x.width - r[0].width) < 1),
    };
  });
  assert.deepEqual(state, { stills: [true, true, true, true], rows: 2, sameWidth: true });
  await ctx.close();
});

test('the switch: grid first, then one per row or a list; it says which is on', async () => {
  const { ctx, page } = await open({ reducedMotion: 'reduce' });
  await page.waitForSelector('.works .views:not([hidden])');
  const state = () =>
    page.evaluate(() => ({
      view: document.querySelector('.works .g').dataset.view,
      pressed: [...document.querySelectorAll('.works .views button')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.view),
      rows: new Set([...document.querySelectorAll('.works a.card')].map((a) => Math.round(a.getBoundingClientRect().top))).size,
      shots: [...document.querySelectorAll('.works .shot')].filter((s) => s.checkVisibility()).length,
    }));
  assert.deepEqual(await state(), { view: 'grid', pressed: ['grid'], rows: 2, shots: 4 });
  await page.click('.works .views [data-view="one"]');
  assert.deepEqual(await state(), { view: 'one', pressed: ['one'], rows: 4, shots: 4 });
  await page.click('.works .views [data-view="list"]');
  assert.deepEqual(await state(), { view: 'list', pressed: ['list'], rows: 4, shots: 0 });
  await page.click('.works .views [data-view="grid"]');
  assert.deepEqual((await state()).view, 'grid');
  await ctx.close();
});

test('pointing at a card plays its reel in place, muted; leaving it stops', async () => {
  const { ctx, page } = await open();
  const cards = page.locator('.works a.card');
  for (const [i, src] of ['/media/vers1ons/reel.mp4', '/media/vera/reel.mp4', '/media/cadence/reel.mp4', '/media/bespoke/v2-flow.mp4'].entries()) {
    await cards.nth(i).scrollIntoViewIfNeeded();
    await cards.nth(i).hover();
    const state = await page.waitForFunction(() => {
      const v = document.querySelector('.works video');
      return v && { src: new URL(v.src).pathname, muted: v.muted, inShot: !!v.closest('.shot') };
    });
    assert.deepEqual(await state.jsonValue(), { src, muted: true, inShot: true });
  }
  await page.mouse.move(5, 5);
  assert.equal(await page.locator('.works video').count(), 0, 'the reel stayed after the pointer left');
  await ctx.close();
});

test('reduced motion: no reel plays', async () => {
  const { ctx, page } = await open({ reducedMotion: 'reduce' });
  await page.waitForTimeout(500);
  await page.hover('.works a.card');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.works video').count(), 0);
  await ctx.close();
});

test('phone: the line, then the cards one under another, nothing off the side', async () => {
  const { ctx, page } = await open({ viewport: PHONE });
  const state = await page.evaluate(() => ({
    rows: new Set([...document.querySelectorAll('.works a.card')].map((a) => Math.round(a.getBoundingClientRect().top))).size,
    lineOnScreen: document.querySelector('h1').getBoundingClientRect().bottom < innerHeight,
  }));
  assert.deepEqual(state, { rows: 4, lineOnScreen: true });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await ctx.close();
});

test('the line is the largest paint, on a phone and on a desktop', async () => {
  for (const viewport of [PHONE, DESKTOP]) {
    const { ctx, page } = await open({ viewport });
    const lcp = await page.evaluate(
      () =>
        new Promise((done) => {
          let last = 'none';
          const timer = setTimeout(() => done(last), 3000);
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) last = e.element?.closest('h1') ? 'h1' : (e.element?.tagName ?? 'none');
          }).observe({ type: 'largest-contentful-paint', buffered: true });
          addEventListener('load', () => setTimeout(() => (clearTimeout(timer), done(last)), 1000));
          if (document.readyState === 'complete') setTimeout(() => (clearTimeout(timer), done(last)), 1000);
        }),
    );
    assert.equal(lcp, 'h1', `the largest paint at ${viewport.width} is ${lcp}`);
    await ctx.close();
  }
});

test('the ND breaks into pixels at the pointer, a new primary each visit; the page ends on Get in touch, not the footer', async () => {
  const { ctx, page } = await open();
  await page.waitForFunction(() => document.querySelector('.works img:not([data-later-src])'));
  const ghosts = () => page.evaluate(() => [...document.querySelectorAll('.mark .ghost')].map((g) => getComputedStyle(g).visibility));
  assert.deepEqual(await ghosts(), ['hidden', 'hidden'], 'the pixel copies show before the pointer comes');
  const m = await page.locator('.mark').boundingBox();
  const tones = [];
  for (let i = 0; i < 3; i++) {
    await page.mouse.move(700, 600);
    await page.mouse.move(m.x + m.width / 2, m.y + m.height / 2);
    tones.push(await page.evaluate(() => document.querySelector('.mark').style.getPropertyValue('--tone')));
  }
  assert.deepEqual(tones, ['var(--art-red)', 'var(--yellow)', 'var(--art-blue)']);
  assert.deepEqual(await ghosts(), ['visible', 'visible']);
  const end = await page.evaluate(() => ({
    close: document.querySelector('.works .close a.big')?.getAttribute('href'),
    footer: !!document.querySelector('footer.site-foot'),
  }));
  assert.deepEqual(end, { close: 'mailto:njdelias@gmail.com', footer: false });
  await ctx.close();
});
