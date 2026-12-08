#!/usr/bin/env node
// Records each /motion piece as a short silent loop for its tile on the
// globe. The pieces (/motion/<id>/) aren't played: they run on their own,
// untouched. They're rendered frame by frame on a clock of our own
// (performance.now and requestAnimationFrame replaced in the page, stepped
// by hand; Playwright's own screenshots wait on the page's frames, which
// this holds, so they're taken over CDP), a thirtieth of a second a step,
// and screenshotted at 1.5x pixel ratio or more (their canvases draw at the
// device's ratio, so they stay sharp, where zoom would blur them).
// Real-time video drops frames unevenly; this doesn't, so a piece that
// repeats exactly (the cheetah's stride) loops without a seam when cut at a
// whole number of repeats. One that never repeats can set `fade`: it runs
// that much longer, and its last `fade` seconds cross-fade into its first.
//
//   node scripts/record-loops.mjs [piece ...]   (starts astro dev itself)
//
// Writes src/motion/loops/<id>.mp4 and <id>.jpg (the still for tiles at the
// globe's edge and for reduced motion). Needs ffmpeg.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'src/motion/loops');
const TMP = join(ROOT, '.loops-tmp');
const Z = 1.5;
// A dev server, if one is already up on PORT; otherwise one of its own.
const PORT = Number(process.env.PORT ?? 4340);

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
  toasts: { seconds: 6.6, fade: 0, scale: 3, still: 2.1 }, // UI, rebuilt alone: three arrive, one swiped, two time out; the still is the three stacked
  tape: { seconds: 6.4, fade: 0, scale: 3 }, // UI, rebuilt alone: a flick, the wall, a catch on 100%
  // The trace, then two characters; then the grid fades out to the orange
  // (`out`, to `bg`), so the loop starts again on an empty tile and traces in.
  // Its still is from 4s in, the grid drawn and the first character there:
  // its first frame is an empty tile.
  cadence: { seconds: 9.8, fade: 0, scale: 3, out: 0.5, bg: '0xff4f24', still: 4 },
};

const only = process.argv.slice(2);
const ids = Object.keys(ART).filter((id) => !only.length || only.includes(id));

mkdirSync(OUT, { recursive: true });
const up = await fetch(`http://localhost:${PORT}/`).then(() => true, () => false);
const serve = up ? null : spawn('npx', ['astro', 'dev', '--port', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
for (let i = 0; i < 150; i++) {
  try {
    await fetch(`http://localhost:${PORT}/motion/cheetah/`);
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
  await p.goto(`http://localhost:${PORT}/motion/${id}/`, { waitUntil: 'networkidle' });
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
  } else if (art.out) {
    // Its last `out` seconds fade to its background: the loop's first frame.
    const fade = `fade=t=out:st=${art.seconds - art.out}:d=${art.out}:color=${art.bg}`;
    execFileSync('ffmpeg', [...input, '-vf', fade, ...encode(mp4, art.scale ? 20 : 30)]);
  } else {
    execFileSync('ffmpeg', [...input, ...encode(mp4, art.scale ? 20 : 30)]);
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(art.still ?? 0), '-i', mp4, '-frames:v', '1', '-q:v', '4', join(OUT, `${id}.jpg`)]);
  console.log(`${id}: ${art.seconds.toFixed(1)}s, ${frames} frames`);
}

for (const id of ids) await recordArt(id, ART[id]);
serve?.kill();
rmSync(TMP, { recursive: true, force: true });
