#!/usr/bin/env node
// Records each /motion piece being used, as a short silent loop for the
// globe (the design lab's /_lab/motion for now). Each piece plays in its
// shot (/_lab/motion/piece/<id>: the piece on its app's color, with cropped
// neighbors), while a small script uses it the way a person would: flips the
// toggle, drags the row, holds the button. No cursor is drawn.
//
//   node scripts/record-loops.mjs [piece ...]   (starts astro dev itself)
//
// The art pieces (/_lab/motion/art/<id>) aren't played: they run on their
// own, untouched. They're rendered frame by frame on a clock of our own
// (performance.now and requestAnimationFrame replaced in the page, stepped
// by hand; Playwright's own screenshots wait on the page's frames, which
// this holds, so they're taken over CDP), a thirtieth of a second a step,
// and screenshotted at 1.5x pixel
// ratio (their canvases draw at the device's ratio, so they stay sharp,
// where zoom would blur them). Real-time video drops frames unevenly; this
// doesn't, so a piece that repeats exactly (the cheetah's stride) loops
// without a seam when cut at a whole number of repeats. One that never
// repeats can set `fade`: it runs that much longer, and its last `fade`
// seconds cross-fade into its first.
//
// Writes src/lab/motion/loops/<id>.mp4 and <id>.jpg (the still for tiles at
// the globe's edge and for reduced motion). Needs ffmpeg. Dev only: nothing
// here reaches dist/.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'src/lab/motion/loops');
const TMP = join(ROOT, '.loops-tmp');
// Laid out at 640x480 and drawn at twice that (html zoom), so the loop is
// sharp when its tile passes the middle of the globe. Coordinates below are
// in the zoomed frame.
const Z = 1.5;
const W = 640 * Z;
const H = 480 * Z;
// The lab's dev server, if it's already up (port 4340, .claude/launch.json);
// otherwise one of its own.
const PORT = Number(process.env.PORT ?? 4340);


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
    // No reset: it counts down to $0, and the loop would end on nothing.
    for (const re of [/240/, /1,975/, /240/]) {
      await tap(p, s.getByRole('button', { name: re }));
      await wait(p, 1500);
    }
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
  // Vera's four: each steps through its states by its own buttons and ends
  // on the one it started on.
  'quote-rotator': async (p, s) => {
    const next = s.locator('[data-step="1"]');
    for (let i = 0; i < 4; i++) {
      await wait(p, 2600);
      await tap(p, next);
    }
    await wait(p, 1400);
  },
  'cross-morph': async (p, s) => {
    for (const id of ['brief', 'examine', 'signoff', 'map']) {
      await wait(p, 1500);
      await tap(p, s.locator(`[data-icon="${id}"]`));
    }
    await wait(p, 1500);
  },
  'dot-field': async (p, s) => {
    for (const to of ['sorted', 'mixed']) {
      await wait(p, 1200);
      await tap(p, s.locator(`[data-layout="${to}"]`));
      await wait(p, 2600);
    }
  },
  'dot-number': async (p, s) => {
    for (const i of [1, 2, 3, 0]) {
      await wait(p, 1900);
      await tap(p, s.locator(`[data-pick="${i}"]`));
    }
    await wait(p, 1900);
  },
};

// Art: seconds to record, and whether the loop is cut or cross-faded.
const ART = {
  cheetah: { seconds: 6.4, fade: 0 }, // 8 strides at 1.25 a second; the ground repeats too
  "glass-n": { seconds: 5.6, fade: 0 }, // one pass of the stages
  foam: { seconds: 6, fade: 0 }, // two bursts; a function of time, so it loops
  hold: { seconds: 5.6, fade: 0, scale: 3 }, // UI, rebuilt alone: a slip, then a full hold
  chips: { seconds: 5.6, fade: 0, scale: 3 }, // add two filters, drop them again
  swipe: { seconds: 5.6, fade: 0, scale: 3 }, // a slip back, a swipe through, Undo
  drag: { seconds: 5.6, fade: 0, scale: 3 }, // the top row to the bottom and back
  vera: { seconds: 9, fade: 0, scale: 3 }, // one turn and one tilt
  toggle: { seconds: 5.6, fade: 0, scale: 3 }, // through the four and back to Original
  ticker: { seconds: 6.4, fade: 0, scale: 3 }, // UI, rebuilt alone: two sales and a sync, then a payout
  toasts: { seconds: 6.6, fade: 0, scale: 3 }, // UI, rebuilt alone: three arrive, one swiped, two time out
  tape: { seconds: 6.4, fade: 0, scale: 3 }, // UI, rebuilt alone: a flick, the wall, a catch on 100%
};

const only = process.argv.slice(2);
const ids = [...Object.keys(PLAY), ...Object.keys(ART)].filter((id) => !only.length || only.includes(id));

mkdirSync(OUT, { recursive: true });
const up = await fetch(`http://localhost:${PORT}/`).then(() => true, () => false);
const serve = up ? null : spawn('npx', ['astro', 'dev', '--port', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
for (let i = 0; i < 150; i++) {
  try {
    await fetch(`http://localhost:${PORT}/_lab/motion/piece/scramble`);
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 200));
  }
}

const launch = () => chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const FPS = 30;
const encode = (out, crf = 30) => ['-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out];

async function recordArt(id, art) {
  // UI pieces record sharper (art.scale), so they hold up opened large.
  const z = art.scale ?? Z;
  const browser = await launch();
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  const p = await browser.newPage({ viewport: { width: 640, height: 480 }, deviceScaleFactor: z });
  await p.addInitScript(() => {
    // No live reload: writing the last piece's video into src/ would
    // otherwise reload this one mid-recording.
    window.WebSocket = class {
      addEventListener() {}
      send() {}
      close() {}
    };
    let now = 0;
    let queue = [];
    performance.now = () => now;
    window.requestAnimationFrame = (cb) => queue.push(cb);
    window.__step = (ms) => {
      now += ms;
      const run = queue;
      queue = [];
      for (const cb of run) cb(now);
    };
  });
  await p.goto(`http://localhost:${PORT}/_lab/motion/art/${id}`, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const cdp = await p.context().newCDPSession(p);
  const frames = Math.round((art.seconds + art.fade) * FPS);
  for (let i = 0; i < frames; i++) {
    await p.evaluate((ms) => window.__step(ms), 1000 / FPS);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 640, height: 480, scale: z } });
    writeFileSync(join(TMP, `f${String(i).padStart(4, '0')}.png`), Buffer.from(data, 'base64'));
  }
  await browser.close();
  const mp4 = join(OUT, `${id}.mp4`);
  const input = ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(TMP, 'f%04d.png')];
  if (art.fade) {
    // Play from `fade` to the end, and over its last `fade` seconds bring in
    // the first `fade`: the loop ends where it starts.
    const f = art.fade;
    const L = art.seconds;
    const graph = `[0]split[a][b];[a]trim=${f}:${L + f},setpts=PTS-STARTPTS[main];[b]trim=0:${f},setpts=PTS-STARTPTS[head];[main][head]xfade=transition=fade:duration=${f}:offset=${L - f}`;
    execFileSync('ffmpeg', [...input, '-filter_complex', graph, ...encode(mp4, art.scale ? 20 : 30)]);
  } else {
    execFileSync('ffmpeg', [...input, ...encode(mp4, art.scale ? 20 : 30)]);
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mp4, '-frames:v', '1', '-q:v', '4', join(OUT, `${id}.jpg`)]);
  console.log(`${id}: ${art.seconds.toFixed(1)}s, ${frames} frames`);
}

for (const id of ids) {
  if (ART[id]) {
    await recordArt(id, ART[id]);
    continue;
  }
  // A fresh browser each time: reusing one across recordings left a grey
  // band along the bottom of some videos.
  const browser = await launch();
  rmSync(TMP, { recursive: true, force: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: TMP, size: { width: W, height: H } } });
  const p = await ctx.newPage();
  const started = Date.now();
  await p.goto(`http://localhost:${PORT}/_lab/motion/piece/${id}`, { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: `html{zoom:${Z}}` });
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
  await browser.close();
  const raw = join(TMP, readdirSync(TMP).find((f) => f.endsWith('.webm')));
  const mp4 = join(OUT, `${id}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(lead), '-i', raw, '-t', String(length), ...encode(mp4)]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', mp4, '-frames:v', '1', '-q:v', '4', join(OUT, `${id}.jpg`)]);
  console.log(`${id}: ${length.toFixed(1)}s`);
}
serve?.kill();
rmSync(TMP, { recursive: true, force: true });
