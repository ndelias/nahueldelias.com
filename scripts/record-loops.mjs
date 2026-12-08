#!/usr/bin/env node
// Records each /motion piece being used, as a short silent loop for the
// globe (the design lab's /_lab/motion for now). Each piece plays alone in a
// 480x360 frame, its caption and notes hidden, while a small script uses it
// the way a person would: flips the toggle, drags the row, holds the button.
// No cursor is drawn: the piece just moves.
//
//   npm run build && node scripts/record-loops.mjs [piece ...]
//
// Writes src/lab/motion/loops/<id>.mp4 and <id>.jpg (the still for tiles at
// the globe's edge and for reduced motion). Needs ffmpeg. Dev only: nothing
// here reaches dist/.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'src/lab/motion/loops');
const TMP = join(ROOT, '.loops-tmp');
// Laid out at 480x360 and drawn at twice that (html zoom), so the loop is
// sharp when its tile passes the middle of the globe. Coordinates below are
// in the zoomed frame.
const Z = 2;
const W = 480 * Z;
const H = 360 * Z;
const PORT = 4394;

// Which page's HTML each piece is in (src/lib/motion.ts pages them).
async function pageOf(id) {
  for (const page of ['/motion/', '/motion/2/', '/motion/3/', '/motion/4/']) {
    const html = await fetch(`http://localhost:${PORT}${page}`).then((r) => (r.ok ? r.text() : ''));
    if (html.includes(`data-piece="${id}"`)) return page;
  }
  throw new Error(`${id}: not on any /motion page`);
}

const wait = (p, ms) => p.waitForTimeout(ms);
const center = async (loc) => {
  const b = await loc.boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, b };
};
async function glide(p, from, to, ms, steps = Math.max(12, Math.round(ms / 16))) {
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await p.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
    await wait(p, ms / steps);
  }
}
// A click at the element's center. (Playwright's own click checks fail
// under html zoom; the mouse is fine.)
async function tap(p, loc) {
  const c = await center(loc);
  await p.mouse.click(c.x, c.y);
}
async function drag(p, from, to, ms) {
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();
  await wait(p, 120);
  await glide(p, from, to, ms);
  await wait(p, 120);
  await p.mouse.up();
}

// How each piece is played. `s` is the stage. Each ends about where it began,
// so the loop's seam is quiet.
const PLAY = {
  'spring-toggle': async (p, s) => {
    for (const label of ['Instrumental', 'Vocals', 'Stems', 'Vocals', 'Original']) {
      await tap(p, s.getByRole('radio', { name: label }).or(s.getByRole('tab', { name: label })).or(s.getByText(label, { exact: true })).first());
      await wait(p, 900);
    }
  },
  'hold-to-confirm': async (p, s) => {
    const b = await center(s.getByRole('button').first());
    await p.mouse.move(b.x, b.y);
    await p.mouse.down();
    await wait(p, 700);
    await p.mouse.up();
    await wait(p, 900);
    await p.mouse.down();
    await wait(p, 2400);
    await p.mouse.up();
    await wait(p, 2200);
  },
  'number-ticker': async (p, s) => {
    for (const re of [/240/, /1,975/, /240/]) {
      await tap(p, s.getByRole('button', { name: re }));
      await wait(p, 1300);
    }
    await tap(p, s.getByRole('button', { name: /reset/i }));
    await wait(p, 1400);
  },
  'copy-button': async (p, s) => {
    await wait(p, 500);
    await tap(p, s.getByRole('button').first());
    await wait(p, 2800);
    await tap(p, s.getByRole('button').first());
    await wait(p, 2800);
  },
  'dither-field': async (p) => {
    const pts = [
      { x: 40, y: 300 },
      { x: 200, y: 120 },
      { x: 360, y: 260 },
      { x: 440, y: 80 },
      { x: 240, y: 200 },
      { x: 40, y: 300 },
    ].map(({ x, y }) => ({ x: x * Z, y: y * Z }));
    for (let i = 1; i < pts.length; i++) await glide(p, pts[i - 1], pts[i], 1100);
    await wait(p, 600);
  },
  'drag-reorder': async (p, s) => {
    const rows = s.locator('li');
    const a = await center(rows.nth(0));
    const d = await center(rows.nth(3));
    await drag(p, a, { x: a.x, y: d.y + 6 * Z }, 1300);
    await wait(p, 900);
    const back = await center(rows.nth(3));
    await drag(p, back, { x: back.x, y: a.y - 6 * Z }, 1300);
    await wait(p, 900);
  },
  'drop-swap': async (p) => {
    await p.mouse.move(W / 2, H / 2);
    await wait(p, 900);
    await p.mouse.wheel(0, 120);
    await wait(p, 2200);
    await p.mouse.wheel(0, -120);
    await wait(p, 2200);
  },
  'tape-slider': async (p, s) => {
    const tapes = s.locator('[role="slider"]');
    const t = await center(tapes.first());
    await drag(p, t, { x: t.x - 150 * Z, y: t.y }, 1100);
    await wait(p, 500);
    await drag(p, { x: t.x - 150 * Z, y: t.y }, { x: t.x + 120 * Z, y: t.y }, 1300);
    await wait(p, 600);
    const q = await center(tapes.nth(1));
    await drag(p, q, { x: q.x + 110 * Z, y: q.y }, 1000);
    await wait(p, 600);
    await tap(p, s.getByText(/reset/i).first());
    await wait(p, 1400);
  },
  'read-to-sign': async (p, s) => {
    const doc = await center(s.locator('[tabindex], article, [data-doc]').last());
    await p.mouse.move(doc.x, doc.y);
    for (let i = 0; i < 14; i++) {
      await p.mouse.wheel(0, 140);
      await wait(p, 260);
    }
    await wait(p, 500);
    const box = s.getByRole('checkbox');
    if (await box.count()) {
      await tap(p, box.first());
      await wait(p, 700);
    }
    const sign = s.getByRole('button', { name: /sign/i });
    if (await sign.count()) await tap(p, sign.first());
    await wait(p, 1600);
  },
  scramble: async (p, s) => {
    const again = s.getByRole('button', { name: /play again/i });
    if (await again.count()) await tap(p, again);
    await wait(p, 2600);
    await glide(p, { x: 120 * Z, y: 120 * Z }, { x: 330 * Z, y: 200 * Z }, 1400);
    await glide(p, { x: 330 * Z, y: 200 * Z }, { x: 200 * Z, y: 290 * Z }, 1000);
    await wait(p, 900);
  },
  'orbit-springs': async (p, s) => {
    const sliders = s.locator('input[type="range"], [role="slider"]');
    const d = await center(sliders.nth(1));
    await drag(p, d, { x: d.x - 120 * Z, y: d.y }, 900);
    await wait(p, 2000);
    await drag(p, { x: d.x - 120 * Z, y: d.y }, d, 900);
    await wait(p, 1800);
  },
  'split-balancer': async (p, s) => {
    const sliders = s.locator('input[type="range"], [role="slider"]');
    const prod = await center(sliders.nth(1));
    await drag(p, prod, { x: prod.x + 140 * Z, y: prod.y }, 1200);
    await wait(p, 700);
    const feat = await center(sliders.nth(2));
    await drag(p, feat, { x: feat.x + 120 * Z, y: feat.y }, 1000);
    await wait(p, 700);
    await tap(p, s.getByRole('button', { name: /split evenly/i }));
    await wait(p, 1800);
  },
  'swipe-delete': async (p, s) => {
    const row = await center(s.locator('li').nth(1));
    await drag(p, row, { x: row.x - 260 * Z, y: row.y }, 800);
    await wait(p, 1400);
    const undo = s.getByRole('button', { name: /undo/i });
    if (await undo.count()) await tap(p, undo.first());
    await wait(p, 1800);
  },
  'toast-stack': async (p, s) => {
    const btn = s.getByRole('button', { name: /save draft/i });
    for (let i = 0; i < 3; i++) {
      await tap(p, btn);
      await wait(p, 650);
    }
    const t = await center(s.locator('[role="status"], ol, ul').last());
    await glide(p, { x: W / 2, y: 40 * Z }, { x: t.x, y: t.y }, 600);
    await wait(p, 1600);
    await p.mouse.move(W / 2, 20 * Z);
    await wait(p, 3200);
  },
  accordion: async (p, s) => {
    for (const re of [/more than one video/i, /payment fails/i, /who gets paid/i]) {
      await tap(p, s.getByText(re).first());
      await wait(p, 1300);
    }
    await wait(p, 600);
  },
};

const only = process.argv.slice(2);
const ids = Object.keys(PLAY).filter((id) => !only.length || only.includes(id));

mkdirSync(OUT, { recursive: true });
const serve = spawn('npx', ['astro', 'preview', '--port', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
for (let i = 0; i < 50; i++) {
  try {
    await fetch(`http://localhost:${PORT}/`);
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 200));
  }
}

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
for (const id of ids) {
  rmSync(TMP, { recursive: true, force: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: TMP, size: { width: W, height: H } } });
  const p = await ctx.newPage();
  const started = Date.now();
  await p.goto(`http://localhost:${PORT}${await pageOf(id)}`, { waitUntil: 'networkidle' });
  // The piece alone, filling the frame, without its caption and notes.
  await p.addStyleTag({
    content: `html{zoom:${Z}}body{overflow:hidden}.frame>header,.motion .head,[data-motion-more]{display:none!important}
      [data-piece='${id}']{position:fixed!important;top:0;left:0;width:${W / Z}px;height:${H / Z}px;z-index:1000;display:grid!important;grid-template-rows:1fr!important}
      [data-piece='${id}'] .caption,[data-piece='${id}'] .foot{display:none!important}
      [data-piece='${id}'] .stage{aspect-ratio:auto!important;height:${H / Z}px}`,
  });
  const s = p.locator(`[data-piece='${id}'] [data-stage]`);
  await wait(p, 1800); // its script loads and settles
  const lead = (Date.now() - started) / 1000;
  try {
    await PLAY[id](p, s);
  } catch (e) {
    console.warn(`${id}: ${e.message.split('\n')[0]}`);
  }
  const length = (Date.now() - started) / 1000 - lead;
  await ctx.close();
  const raw = join(TMP, readdirSync(TMP).find((f) => f.endsWith('.webm')));
  const mp4 = join(OUT, `${id}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(lead), '-i', raw, '-t', String(length), '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mp4, '-frames:v', '1', '-q:v', '4', join(OUT, `${id}.jpg`)]);
  console.log(`${id}: ${length.toFixed(1)}s`);
}
await browser.close();
serve.kill();
rmSync(TMP, { recursive: true, force: true });
