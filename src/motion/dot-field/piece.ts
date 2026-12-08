// M18, the dot field, from Vera's research page. 2,000 dots, one per coded
// post: lime for people describing the problem first-hand, ink for people
// discussing it, grey for the rest. As sampled, they sit in a fixed shuffle;
// sorted, they gather by kind, so the share you could only guess at becomes
// a block you can see. Each dot eases to its new slot (1.4s, cubic out),
// starting a little later the further down and right its slot is, so the
// field reorders in a sweep. The first time it's seen, the dots drift in
// from scattered places. While on screen it flips between the two every
// few seconds; the buttons pick one and restart the wait. Reduced motion:
// the dots jump, and nothing flips on its own.

import { define } from '../runtime';

const COLS = 50;
const MOVE_MS = 1400;
const HOLD_MS = 2600;
const STAGGER_MS = 500;
type Layout = 'mixed' | 'sorted';

const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const seeded = (seed: number) => {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
};

define('dot-field', (stage, { reduce }) => {
  const root = stage.querySelector<HTMLElement>('[data-field]')!;
  const wrap = root.querySelector<HTMLElement>('[data-wrap]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-canvas]')!;
  const ctx = canvas.getContext('2d')!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-layout]')];
  const [a, b, c] = root.dataset.counts!.split(',').map(Number);
  const n = a + b + c;

  // Each dot's kind, and its slot in each layout.
  const kind = new Uint8Array(n).map((_, i) => (i < a ? 0 : i < a + b ? 1 : 2));
  const order = Array.from({ length: n }, (_, i) => i);
  const rand = seeded(20261021);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const slot: Record<Layout, Uint16Array> = { mixed: new Uint16Array(n), sorted: new Uint16Array(n).map((_, i) => i) };
  order.forEach((dot, s) => (slot.mixed[dot] = s));
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const fromX = new Float32Array(n);
  const fromY = new Float32Array(n);
  const alpha = new Float32Array(n).fill(1);

  const rows = Math.ceil(n / COLS);
  let cellPx = 0;
  let layout: Layout = 'mixed';
  let raf = 0;
  let timer = 0;
  let playing = false;
  let started = false;
  let colors = ['', '', ''];
  const readColors = () => {
    const css = getComputedStyle(root);
    colors = [css.getPropertyValue('--lime').trim(), css.color, css.getPropertyValue('--dot').trim()];
  };

  const target = (s: number) => [(s % COLS) * cellPx, Math.floor(s / COLS) * cellPx] as const;
  const draw = () => {
    const dot = Math.max(2, cellPx * 0.74);
    const r = Math.min(2.5, dot / 3);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = alpha[i];
      ctx.fillStyle = colors[kind[i]];
      ctx.beginPath();
      ctx.roundRect(x[i], y[i], dot, dot, r);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  const place = (to: Layout) => {
    for (let i = 0; i < n; i++) [x[i], y[i]] = target(slot[to][i]);
    draw();
  };
  const resize = () => {
    const w = wrap.clientWidth;
    cellPx = w / COLS;
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(rows * cellPx * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${rows * cellPx}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const moveTo = (to: Layout, intro = false) => {
    cancelAnimationFrame(raf);
    const r = seeded(7);
    for (let i = 0; i < n; i++) {
      fromX[i] = intro ? r() * wrap.clientWidth : x[i];
      fromY[i] = intro ? r() * rows * cellPx : y[i];
      if (intro) alpha[i] = 0;
    }
    const start = performance.now();
    const step = (now: number) => {
      let running = false;
      for (let i = 0; i < n; i++) {
        const s = slot[to][i];
        const [tx, ty] = target(s);
        const delay = (((s % COLS) + Math.floor(s / COLS)) / (COLS + rows)) * STAGGER_MS;
        const t = Math.min(1, Math.max(0, (now - start - delay) / MOVE_MS));
        if (t < 1) running = true;
        const e = ease(t);
        x[i] = fromX[i] + (tx - fromX[i]) * e;
        y[i] = fromY[i] + (ty - fromY[i]) * e;
        if (intro) alpha[i] = e;
      }
      draw();
      if (running) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };

  const set = (to: Layout) => {
    layout = to;
    buttons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.layout === to)));
    if (reduce) place(to);
    else moveTo(to);
  };
  const schedule = () => {
    clearTimeout(timer);
    if (playing && !reduce) timer = window.setTimeout(() => (set(layout === 'mixed' ? 'sorted' : 'mixed'), schedule()), MOVE_MS + HOLD_MS);
  };
  buttons.forEach((btn) =>
    btn.addEventListener('click', () => {
      const to = btn.dataset.layout as Layout;
      if (to !== layout) set(to);
      schedule();
    }),
  );

  readColors();
  resize();
  place('mixed');
  new ResizeObserver(() => {
    resize();
    place(layout);
  }).observe(wrap);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    readColors();
    draw();
  });

  return {
    play() {
      if (playing) return;
      playing = true;
      if (!started && !reduce) {
        started = true;
        moveTo('mixed', true);
      }
      schedule();
    },
    pause() {
      playing = false;
      clearTimeout(timer);
    },
  };
});
