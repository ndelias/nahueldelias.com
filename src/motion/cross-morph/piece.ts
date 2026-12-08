// M17, the cross-stitch morph, from Vera's agent diagram. Each icon is
// drawn once on a 30x30 canvas in three flat colors (body, detail, lime),
// read back, and stitched as crosses: a light body, ink detail, and lime
// where the icon wants something to stand out (the check). Changing icon,
// cells the two icons share swap in place at random moments, cells only the
// old one had drift outward from the center, shrink and fade, and the new
// ones land, so one object breaks apart into the next in under a second.
// While on screen it moves to the next step every few seconds; picking one
// restarts the wait. Reduced motion: icons swap in place.

import { define } from '../runtime';

type Draw = (g: OffscreenCanvasRenderingContext2D) => void;
const GRID = 30;
const MORPH_MS = 950;
const HOLD_MS = 2600;

// Red = body, green = detail, blue = lime.
const ICONS: Record<string, Draw> = {
  map: (g) => {
    g.fillStyle = '#f00';
    g.beginPath();
    [[3, 7], [10, 4], [19, 7], [27, 4], [27, 24], [19, 27], [10, 24], [3, 27]].forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fill();
    g.strokeStyle = '#0f0';
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    [[6, 22], [11, 15], [17, 19], [22, 11]].forEach(([x, y]) => g.lineTo(x, y));
    g.stroke();
    g.fillStyle = '#00f';
    g.beginPath();
    g.arc(22, 10, 3.2, 0, Math.PI * 2);
    g.fill();
  },
  brief: (g) => {
    g.fillStyle = '#f00';
    g.beginPath();
    [[6, 2], [19, 2], [25, 8], [25, 28], [6, 28]].forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fill();
    g.fillStyle = '#0f0';
    g.beginPath();
    [[18, 2], [25, 9], [18, 9]].forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fill();
    for (const [y, w] of [[13, 14], [17, 12], [21, 14], [25, 8]]) g.fillRect(9, y - 1, w, 2);
  },
  examine: (g) => {
    g.fillStyle = '#f00';
    g.beginPath();
    g.arc(12.5, 12.5, 9.5, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#0f0';
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(12.5, 12.5, 9.5, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 4.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(20, 20);
    g.lineTo(26.5, 26.5);
    g.stroke();
    g.fillStyle = '#0f0';
    g.font = 'bold 13px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 12.5, 13.5);
  },
  signoff: (g) => {
    g.fillStyle = '#f00';
    g.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 ? 12 : 13.8;
      g.lineTo(15 + Math.cos(a) * r, 15 + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = '#0f0';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(15, 15, 9.5, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#00f';
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(10, 15.5);
    g.lineTo(13.5, 19);
    g.lineTo(20.5, 11);
    g.stroke();
  },
};

// 0 empty, 1 body, 2 detail, 3 lime.
function rasterize(draw: Draw): Uint8Array {
  const g = new OffscreenCanvas(GRID, GRID).getContext('2d')!;
  draw(g);
  const data = g.getImageData(0, 0, GRID, GRID).data;
  const out = new Uint8Array(GRID * GRID);
  for (let i = 0; i < out.length; i++) {
    const [r, gr, b, a] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]];
    if (a < 110) continue;
    out[i] = b > 110 ? 3 : gr > 110 ? 2 : r > 0 ? 1 : 0;
  }
  return out;
}

define('cross-morph', (stage, { reduce }) => {
  const root = stage.querySelector<HTMLElement>('[data-morph]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-canvas]')!;
  const ctx = canvas.getContext('2d')!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-icon]')];
  const cells: Record<string, Uint8Array> = {};
  for (const id in ICONS) cells[id] = rasterize(ICONS[id]);
  let current: Uint8Array | null = null;
  let at = 0;
  let raf = 0;
  let timer = 0;
  let playing = false;

  const size = canvas.clientWidth;
  const dpr = devicePixelRatio || 1;
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cell = size / GRID;
  const colors = () => {
    const css = getComputedStyle(root);
    return { body: css.getPropertyValue('--body').trim(), ink: css.color, lime: css.getPropertyValue('--lime').trim() };
  };
  let tone = colors();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    tone = colors();
    if (current) paint(current);
  });

  const cross = (cx: number, cy: number, kind: number, scale: number, alpha: number) => {
    if (!kind || scale <= 0 || alpha <= 0) return;
    ctx.globalAlpha = alpha;
    const h = cell * 0.36 * scale;
    if (kind === 3) {
      ctx.fillStyle = tone.lime;
      ctx.fillRect(cx - cell / 2, cy - cell / 2, cell, cell);
    }
    ctx.strokeStyle = kind === 1 ? tone.body : tone.ink;
    ctx.lineWidth = Math.max(1, cell * 0.24 * scale);
    ctx.beginPath();
    ctx.moveTo(cx - h, cy - h);
    ctx.lineTo(cx + h, cy + h);
    ctx.moveTo(cx + h, cy - h);
    ctx.lineTo(cx - h, cy + h);
    ctx.stroke();
  };
  const paint = (c: Uint8Array) => {
    ctx.clearRect(0, 0, size, size);
    ctx.lineCap = 'round';
    for (let i = 0; i < c.length; i++) cross(((i % GRID) + 0.5) * cell, (Math.floor(i / GRID) + 0.5) * cell, c[i], 1, 1);
    ctx.globalAlpha = 1;
  };

  const show = (i: number) => {
    at = i;
    const id = buttons[i].dataset.icon!;
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    canvas.setAttribute('aria-label', buttons[i].textContent!);
    const to = cells[id];
    const from = current;
    current = to;
    cancelAnimationFrame(raf);
    if (!from || reduce) return paint(to);
    const n = to.length;
    const outAt = Float32Array.from({ length: n }, () => Math.random() * 0.5);
    const inAt = Float32Array.from({ length: n }, () => 0.3 + Math.random() * 0.55);
    const swapAt = Float32Array.from({ length: n }, () => 0.2 + Math.random() * 0.5);
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / MORPH_MS);
      ctx.clearRect(0, 0, size, size);
      ctx.lineCap = 'round';
      for (let k = 0; k < n; k++) {
        const a = from[k];
        const b = to[k];
        const gx = k % GRID;
        const gy = Math.floor(k / GRID);
        let x = (gx + 0.5) * cell;
        let y = (gy + 0.5) * cell;
        if (a && b) cross(x, y, t < swapAt[k] ? a : b, 1, 1);
        else if (a) {
          // Leaving: drift away from the center, shrink and fade.
          const p = Math.min(1, Math.max(0, (t - outAt[k]) / 0.25));
          if (p >= 1) continue;
          const dx = gx - GRID / 2;
          const dy = gy - GRID / 2;
          const len = Math.hypot(dx, dy) || 1;
          x += (dx / len) * p * cell * 2.2;
          y += (dy / len) * p * cell * 2.2;
          cross(x, y, a, 1 - p * 0.6, 1 - p);
        } else if (b) {
          const p = Math.min(1, Math.max(0, (t - inAt[k]) / 0.15));
          cross(x, y, b, p, p);
        }
      }
      ctx.globalAlpha = 1;
      if (t < 1) raf = requestAnimationFrame(step);
      else paint(to);
    };
    raf = requestAnimationFrame(step);
  };

  const schedule = () => {
    clearTimeout(timer);
    if (playing && !reduce) timer = window.setTimeout(() => (show((at + 1) % buttons.length), schedule()), HOLD_MS);
  };
  buttons.forEach((b, i) =>
    b.addEventListener('click', () => {
      if (i !== at) show(i);
      schedule();
    }),
  );
  show(0);

  return {
    play() {
      if (playing) return;
      playing = true;
      schedule();
    },
    pause() {
      playing = false;
      clearTimeout(timer);
    },
  };
});
