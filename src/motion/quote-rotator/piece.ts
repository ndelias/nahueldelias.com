// M16, the quote rotator, from Vera's research page. Between quotes the box
// fills with small square cells in a random order, the quote changes under
// them, and they clear in a different random order: the text breaks into
// pixels and resolves into the next. A few cells are lime, the way Vera
// marks things. Drawn on a canvas over the quotes, in the box's own colors
// (read from the stage, so the theme follows). While on screen it moves on
// every few seconds; the arrows step it, and restart the wait. Reduced
// motion: the quotes swap instantly, and nothing advances on its own.

import { define } from '../runtime';

const HOLD_MS = 4200;
const HALF_MS = 650;
const CELL = 14;

const shuffled = (n: number) => {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

define('quote-rotator', (stage, { reduce }) => {
  const root = stage.querySelector<HTMLElement>('[data-rotator]')!;
  const box = root.querySelector<HTMLElement>('[data-quotes]')!;
  const quotes = [...root.querySelectorAll<HTMLElement>('[data-quote]')];
  const dots = [...root.querySelectorAll<HTMLElement>('.dots i')];
  const canvas = root.querySelector<HTMLCanvasElement>('[data-cells]')!;
  const ctx = canvas.getContext('2d')!;
  let index = 0;
  let busy = false;
  let playing = false;
  let timer = 0;

  const set = (to: number) => {
    index = to;
    quotes.forEach((q, i) => (i === to ? q.removeAttribute('aria-hidden') : q.setAttribute('aria-hidden', 'true')));
    dots.forEach((d, i) => d.classList.toggle('on', i === to));
  };

  const go = (next: number) => {
    const to = ((next % quotes.length) + quotes.length) % quotes.length;
    if (reduce) return set(to);
    if (busy) return;
    busy = true;
    const w = box.clientWidth;
    const h = box.clientHeight;
    const dpr = devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(root);
    const bg = css.getPropertyValue('--cells-bg').trim() || '#fff';
    const dot = css.getPropertyValue('--cells-dot').trim() || '#ddd';
    const lime = css.getPropertyValue('--lime').trim() || '#c9f23c';
    const cols = Math.ceil(w / CELL);
    const rows = Math.ceil(h / CELL);
    const total = cols * rows;
    const lit = new Set(shuffled(total).slice(0, Math.round(total * 0.04)));
    const cover = shuffled(total);
    const rank = new Int32Array(total);
    shuffled(total).forEach((cell, i) => (rank[cell] = i));
    const cell = (i: number) => {
      const x = (i % cols) * CELL;
      const y = Math.floor(i / cols) * CELL;
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, CELL, CELL);
      ctx.fillStyle = lit.has(i) ? lime : dot;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 2);
      ctx.fill();
    };
    const start = performance.now();
    let swapped = false;
    const step = (now: number) => {
      const t = now - start;
      ctx.clearRect(0, 0, w, h);
      if (t < HALF_MS) {
        const shown = Math.floor((t / HALF_MS) * total);
        for (let k = 0; k < shown; k++) cell(cover[k]);
      } else {
        if (!swapped) {
          swapped = true;
          set(to);
        }
        const gone = Math.floor(((t - HALF_MS) / HALF_MS) * total);
        for (let i = 0; i < total; i++) if (rank[i] >= gone) cell(i);
      }
      if (t < HALF_MS * 2) requestAnimationFrame(step);
      else {
        ctx.clearRect(0, 0, w, h);
        busy = false;
      }
    };
    requestAnimationFrame(step);
  };

  const schedule = () => {
    clearTimeout(timer);
    if (playing && !reduce) timer = window.setTimeout(() => (go(index + 1), schedule()), HOLD_MS);
  };
  root.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((b) =>
    b.addEventListener('click', () => {
      go(index + Number(b.dataset.step));
      schedule();
    }),
  );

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
