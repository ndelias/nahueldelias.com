// Measures each globe loop (src/lab/motion/loops/*.mp4): its background
// colour, and the box its moving parts cover over the whole loop, as shares
// of the frame. The globe uses these to fit each tile, whatever its shape,
// so the component is never cut off and the space round it is filled with
// its own background. Writes src/lab/motion/loops/boxes.json.
//
//   node scripts/loop-boxes.mjs            every loop
//   node scripts/loop-boxes.mjs swipe hold  just these (the rest are kept)
//
// Needs ffmpeg. Frames are read small (160x120, 5 a second): plenty for a
// box, and quick.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const DIR = 'src/lab/motion/loops';
const OUT = `${DIR}/boxes.json`;
const W = 160;
const H = 120;
const DIFF = 20; // a channel this far from the background counts as content
const PAD = 2; // px at 160 wide, round the box

const only = process.argv.slice(2);
const ids = readdirSync(DIR)
  .filter((f) => f.endsWith('.mp4'))
  .map((f) => f.slice(0, -4))
  .filter((id) => !only.length || only.includes(id));
const out = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};

for (const id of ids) {
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', `${DIR}/${id}.mp4`, '-vf', `fps=5,scale=${W}:${H}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { maxBuffer: 1 << 28 },
  );
  const size = W * H * 3;
  const frames = raw.length / size;
  // The background: the commonest colour round the first frame's edge.
  const tally = new Map();
  const px = (f, x, y) => {
    const i = f * size + (y * W + x) * 3;
    return [raw[i], raw[i + 1], raw[i + 2]];
  };
  for (let x = 0; x < W; x++)
    for (const y of [0, 1, H - 2, H - 1]) {
      const key = px(0, x, y).map((c) => c >> 2).join();
      tally.set(key, (tally.get(key) ?? 0) + 1);
    }
  const [top] = [...tally].sort((a, b) => b[1] - a[1])[0];
  const bg = top.split(',').map((c) => (Number(c) << 2) + 2);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let f = 0; f < frames; f++)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const p = px(f, x, y);
        if (Math.max(Math.abs(p[0] - bg[0]), Math.abs(p[1] - bg[1]), Math.abs(p[2] - bg[2])) <= DIFF) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) [x0, y0, x1, y1] = [0, 0, W - 1, H - 1];
  x0 = Math.max(0, x0 - PAD);
  y0 = Math.max(0, y0 - PAD);
  x1 = Math.min(W - 1, x1 + PAD);
  y1 = Math.min(H - 1, y1 + PAD);
  const r = (n) => Math.round(n * 1000) / 1000;
  out[id] = {
    bg: `#${bg.map((c) => Math.min(255, c).toString(16).padStart(2, '0')).join('')}`,
    box: [r(x0 / W), r(y0 / H), r((x1 + 1 - x0) / W), r((y1 + 1 - y0) / H)],
  };
  console.log(id.padEnd(16), out[id].bg, out[id].box.join(' '));
}
writeFileSync(OUT, JSON.stringify(Object.fromEntries(Object.entries(out).sort()), null, 2) + '\n');
