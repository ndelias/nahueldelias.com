// The header on a phone (Frame.astro): the menu button opens the links
// under the header and Esc closes it, handing focus back. And the ND intro
// (Intro.astro, Base.astro's head script): it shows on the first page of a
// visit only, a tap lifts it, and it never shows with reduced motion or in
// an automated browser. These tests pretend not to be automated to see it.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launch, serve } from '../../scripts/lib/browser.mjs';

const DIST = join(resolve(import.meta.dirname, '../..'), 'dist');
const PHONE = { width: 390, height: 760 };

let server;
let browser;
before(async () => {
  assert.ok(existsSync(DIST), 'No dist/. Run `npm run build` first.');
  server = await serve(DIST);
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

const human = () => Object.defineProperty(navigator, 'webdriver', { get: () => false });
const html = (page) => page.evaluate(() => document.documentElement.className.split(' '));

test('the phone menu opens under the header, and Esc closes it and returns focus', async () => {
  const ctx = await browser.newContext({ viewport: PHONE });
  const page = await ctx.newPage();
  await page.goto(server.origin + '/work/', { waitUntil: 'load' });
  const drawer = () => page.evaluate(() => getComputedStyle(document.querySelector('#site-menu')).visibility);
  assert.equal(await drawer(), 'hidden');
  await page.click('[data-menu-button]');
  assert.equal(await page.getAttribute('[data-menu-button]', 'aria-expanded'), 'true');
  await page.waitForTimeout(600);
  assert.equal(await drawer(), 'visible');
  assert.ok(await page.isVisible('#site-menu a[href="/work"][aria-current="page"]'));
  await page.keyboard.press('Escape');
  assert.equal(await page.getAttribute('[data-menu-button]', 'aria-expanded'), 'false');
  assert.ok(await page.evaluate(() => document.activeElement.matches('[data-menu-button]')));
  await page.waitForTimeout(600);
  assert.equal(await drawer(), 'hidden');
  await ctx.close();
});

test('the intro plays on the first page of a visit, lifts on a tap, and not again', async () => {
  const ctx = await browser.newContext({ viewport: PHONE });
  await ctx.addInitScript(human);
  const page = await ctx.newPage();
  await page.goto(server.origin + '/', { waitUntil: 'load' });
  assert.ok((await html(page)).includes('intro'), 'no intro on the first page');
  assert.ok(await page.isVisible('.nd-intro'));
  await page.mouse.click(200, 400);
  await page.waitForFunction(() => !document.documentElement.classList.contains('intro'), null, { timeout: 2000 });
  assert.equal(await page.isVisible('.nd-intro'), false);
  await page.goto(server.origin + '/work/', { waitUntil: 'load' });
  assert.ok(!(await html(page)).includes('intro'), 'the intro played again');
  await ctx.close();
});

test('the intro ends on its own and leaves the page as it was', async () => {
  const ctx = await browser.newContext({ viewport: PHONE });
  await ctx.addInitScript(human);
  const page = await ctx.newPage();
  await page.goto(server.origin + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => !document.documentElement.classList.contains('intro'), null, { timeout: 5000 });
  assert.equal(await page.isVisible('.nd-intro'), false);
  await ctx.close();
});

test('no intro with reduced motion, or in an automated browser', async () => {
  for (const [opts, init] of [[{ reducedMotion: 'reduce' }, human], [{}, null]]) {
    const ctx = await browser.newContext({ viewport: PHONE, ...opts });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    await page.goto(server.origin + '/', { waitUntil: 'load' });
    assert.ok(!(await html(page)).includes('intro'));
    assert.equal(await page.isVisible('.nd-intro'), false);
    await ctx.close();
  }
});
