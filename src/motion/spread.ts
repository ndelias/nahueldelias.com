// Which /motion piece goes in each of the globe's slots. Run at build time
// (src/pages/motion/index.astro writes it into the page as data-order), so
// the 30,000 swap passes cost the visitor nothing: on a throttled phone they
// held up the globe's first paint.

export const COLS = 12; // more than fit across the front, so no tile shows twice
export const ROWS = 12;

/** Which piece goes in each slot, the same on every load. Slot by slot, it
    takes the piece whose nearest copy is farthest away (measured on the
    globe, bricks and wrap-around included), among the pieces used least so
    far. Then it swaps pairs of slots whenever that pushes copies of a piece
    farther apart (about 30ms, once). Copies of one piece end up nearly three
    tiles apart, so none sits beside or just past itself. */
export function spread(pieces: number, cols: number, rows: number): number[] {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pos = (s: number) => [(s % cols) + (Math.floor(s / cols) % 2) * 0.5, Math.floor(s / cols)];
  const wrap = (d: number, n: number) => Math.min(Math.abs(d) % n, n - (Math.abs(d) % n));
  const dist = (a: number, b: number) => {
    const [ax, ay] = pos(a);
    const [bx, by] = pos(b);
    return Math.hypot(wrap(ax - bx, cols), wrap(ay - by, rows));
  };
  const where: number[][] = Array.from({ length: pieces }, () => []);
  const out: number[] = [];
  for (let s = 0; s < cols * rows; s++) {
    const least = Math.min(...where.map((w) => w.length));
    let best = 0;
    let bestScore = -1;
    let bestTie = 0;
    for (let p = 0; p < pieces; p++) {
      if (where[p].length > least + 1) continue;
      const nearest = Math.min(6, ...where[p].map((t) => dist(s, t)));
      const score = nearest - (where[p].length > least ? 0.5 : 0);
      const tie = rand();
      if (score > bestScore || (score === bestScore && tie > bestTie)) [best, bestScore, bestTie] = [p, score, tie];
    }
    out.push(best);
    where[best].push(s);
  }
  // Swap passes: a copy closer than SPACE to another copy of its piece costs
  // (SPACE - distance)²; keep any swap that lowers the cost.
  const SPACE = 3.5;
  const n = out.length;
  const cost = (s: number, piece: number, skip: number) => {
    let c = 0;
    for (let k = 0; k < n; k++) {
      if (k === s || k === skip || out[k] !== piece) continue;
      const d = dist(s, k);
      if (d < SPACE) c += (SPACE - d) ** 2;
    }
    return c;
  };
  for (let i = 0; i < 30000; i++) {
    const a = Math.floor(rand() * n);
    const b = Math.floor(rand() * n);
    if (out[a] === out[b]) continue;
    if (cost(a, out[b], b) + cost(b, out[a], a) < cost(a, out[a], b) + cost(b, out[b], a)) [out[a], out[b]] = [out[b], out[a]];
  }
  return out;
}
