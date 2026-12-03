#!/usr/bin/env node
// The homepage cards' frames as grids of characters, for their loading box:
// until a frame held back past the first paint arrives, its card is the
// grid drawn faint in the HTML (src/components/home/WorkCard.astro), and the
// frame fades in over it. The same idea as the photo's characters
// (scripts/portrait.mjs).
//
//   node scripts/card-grids.mjs   (writes src/assets/work-grids.json)
//
// Every entry's still (src/assets/<section>/<entry>/still.webp), keyed by
// the entry's id (its folder). Cropped to the card's shape (16:10, centred,
// as object-fit: cover shows it), shrunk to 64×24 cells (a mono cell is
// about 0.6 as wide as it is tall), each cell sharpened against its
// neighbours, and mapped to a ramp of characters by how far it is from the
// frame's background: the background empty, the interface dense. Re-run when a still
// changes; tests/card-grids.test.mjs fails if one is missing or stale.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'src/assets/work-grids.json');
export const COLS = 64;
export const ROWS = 24;
const BOX = 16 / 10;
const RAMP = ' .:-=+*xzYX%#'; // as the portrait's: empty → dense

/** Every still, as [id, path]. */
export async function stills() {
  const out = [];
  for (const section of ['work', 'studies', 'data', 'play']) {
    const dir = join(ROOT, 'src/assets', section);
    if (!existsSync(dir)) continue;
    for (const id of (await readdir(dir)).sort()) {
      const path = join(dir, id, 'still.webp');
      if (existsSync(path)) out.push([id, path]);
    }
  }
  return out;
}

export async function grid(path) {
  const img = sharp(path);
  const { width, height } = await img.metadata();
  let sw = width;
  let sh = sw / BOX;
  if (sh > height) {
    sh = height;
    sw = sh * BOX;
  }
  const { data } = await img
    .extract({ left: Math.round((width - sw) / 2), top: Math.round((height - sh) / 2), width: Math.round(sw), height: Math.round(sh) })
    .resize(COLS, ROWS, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const N = COLS * ROWS;
  const lum = new Float32Array(N);
  for (let i = 0; i < N; i++) lum[i] = 0.299 * data[i * 3] + 0.587 * data[i * 3 + 1] + 0.114 * data[i * 3 + 2];
  // Sharpened: each cell against the average of its neighbours, so edges
  // (a card's border, a line of text) read at this size.
  const sharp2 = new Float32Array(N);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= COLS || yy >= ROWS) continue;
          sum += lum[yy * COLS + xx];
          n++;
        }
      }
      const i = y * COLS + x;
      sharp2[i] = lum[i] + 0.8 * (lum[i] - sum / n);
    }
  }
  // Drawn by how far each cell is from the frame's own background (its
  // median), not by brightness: a screen's background stays empty and its
  // interface comes up in characters, light screens and dark alike. The
  // distance is stretched to its 97th percentile.
  const median = [...sharp2].sort((a, b) => a - b)[Math.floor(N / 2)];
  const dist = sharp2.map((v) => Math.abs(v - median));
  const top = [...dist].sort((a, b) => a - b)[Math.floor(N * 0.97)];
  const rows = [];
  for (let y = 0; y < ROWS; y++) {
    let row = '';
    for (let x = 0; x < COLS; x++) {
      const v = Math.min(1, dist[y * COLS + x] / Math.max(1, top));
      row += RAMP[Math.round(v * (RAMP.length - 1))];
    }
    rows.push(row);
  }
  return rows;
}

/** A short hash of a still's file, so a stale grid can be caught. The
 *  file's bytes, not its decoded pixels, so it's the same whatever version
 *  of sharp reads it. */
export const digest = async (path) => createHash('sha256').update(await readFile(path)).digest('hex').slice(0, 12);

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = {};
  for (const [id, path] of await stills()) out[id] = { cols: COLS, rows: ROWS, of: await digest(path), grid: await grid(path) };
  await writeFile(OUT, JSON.stringify(out) + '\n');
  for (const [id, g] of Object.entries(out)) console.log(`${id}\n${g.grid.join('\n')}\n`);
}
