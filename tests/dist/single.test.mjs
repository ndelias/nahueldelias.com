// The shipped homepage with its real entries (dist/, no fixtures):
// vers1ons, Vera, Cadence and Bespoke, nothing unbuilt in sight. The
// homepage itself is tested in home.test.mjs.

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { launch, serve } from '../../scripts/lib/browser.mjs';

const DIST = join(resolve(import.meta.dirname, '../..'), 'dist');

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

async function open() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(server.origin + '/', { waitUntil: 'load' });
  return { ctx, page };
}

test('no fixture is built or linked', async () => {
  assert.equal(existsSync(join(DIST, 'work/blast-radius')), false);
  for (const page of ['index.html', 'about/index.html']) {
    const html = await readFile(join(DIST, page), 'utf8');
    for (const placeholder of ['Blast Radius', '[Role]', '[One line.]', 'Fixture']) assert.ok(!html.includes(placeholder), `"${placeholder}" on ${page}`);
  }
  for (const page of ['work/vers1ons/index.html', 'work/vera/index.html']) {
    const html = await readFile(join(DIST, page), 'utf8');
    for (const placeholder of ['[Role]', '[One line.]', 'Fixture']) assert.ok(!html.includes(placeholder), `"${placeholder}" on ${page}`);
  }
  const hub = await readFile(join(DIST, 'work/vers1ons/index.html'), 'utf8');
  assert.ok(/class="next[^>]*>[\s\S]*?href="\/work\/vera\/"/.test(hub) || hub.includes('href="/work/vera/"'), 'the vers1ons hub does not lead on to Vera');
});

test('vers1ons, Vera, Cadence and Bespoke, in order, a card each', async () => {
  const { ctx, page } = await open();
  const titles = await page.evaluate(() => [...document.querySelectorAll('.works a.card .t')].map((t) => t.textContent.trim()));
  assert.deepEqual(titles, ['vers1ons', 'Vera', 'Cadence', 'Bespoke']);
  await ctx.close();
});

test('arrow keys on the page have nothing to do, and leave it alone', async () => {
  const { ctx, page } = await open();
  const prevented = await page.evaluate(() => {
    const e = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    document.body.dispatchEvent(e);
    return e.defaultPrevented;
  });
  assert.equal(prevented, false);
  await ctx.close();
});

test('every visit lands in light, even with the system in dark; the toggle switches and is remembered', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await ctx.route('**/*.mp4', (route) => route.abort());
  const page = await ctx.newPage();
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.goto(server.origin + '/', { waitUntil: 'load' });
  assert.equal(await bg(), 'rgb(242, 241, 237)', 'not light on landing');
  await page.click('[data-theme-toggle]');
  assert.equal(await bg(), 'rgb(22, 21, 19)', 'the toggle did not switch to dark');
  await page.goto(server.origin + '/work/vers1ons/', { waitUntil: 'load' });
  assert.equal(await bg(), 'rgb(22, 21, 19)', 'dark was not remembered');
  await ctx.close();
});
