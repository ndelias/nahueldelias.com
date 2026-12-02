// Project cards' behaviours, shared by the homepage (home.ts) and the lab's
// layouts (src/lab/home/lab.ts): a card plays its project's reel in place
// while pointed at or focused, and a small tip follows the cursor over
// anything with data-tip. Under reduced motion there are no reels, and the
// tip sits still beside the cursor.

import grids from '../assets/work-grids.json';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Frames held back until after the first paint (WorkCard's `later`).
 *  While one loads, its card is a loading box made of characters: an edge
 *  of + - | around the frame (the reel's first frame, as characters from
 *  scripts/card-grids.mjs) drawn faint and still,
 *  a soft wave brightening the characters as it crosses, until the frame
 *  fades in over it. Nothing is random, so nothing flickers. It only fills
 *  the wait: a frame that's already cached just shows, and the frame never
 *  waits on the wave. Under reduced motion the box is still. `slow` holds
 *  each frame back that many ms (the lab, to see it on a fast connection). */
export function later({ slow = 0 } = {}) {
  for (const img of document.querySelectorAll<HTMLImageElement>('img[data-later-src]')) {
    const load = () => {
      img.srcset = img.dataset.laterSrcset ?? '';
      img.src = img.dataset.laterSrc!;
      img.removeAttribute('data-later-src');
    };
    const grid = (grids as Record<string, Grid>)[img.dataset.grid ?? ''];
    if (!grid) {
      load();
      continue;
    }
    if (slow) {
      loading(img, grid);
      setTimeout(load, slow);
      continue;
    }
    load();
    // Already here (the cache): it just shows.
    if (!(img.complete && img.naturalWidth)) loading(img, grid);
  }
}

interface Grid {
  cols: number;
  rows: number;
  grid: string[];
}

function loading(img: HTMLImageElement, { cols, rows, grid }: Grid) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', transition: 'opacity 0.3s var(--ease)' });
  img.style.opacity = '0';
  // The box itself is characters too: the card's fill and edge give way to
  // a border drawn on the grid's outer ring, until the frame is in.
  const shot = img.parentElement!;
  shot.style.background = shot.style.outline = 'none';
  shot.prepend(canvas);
  let running = true;
  const arrived = () => {
    running = false;
    img.style.transition = 'opacity 0.3s var(--ease)';
    img.style.opacity = '1';
    canvas.style.opacity = '0';
    setTimeout(() => {
      canvas.remove();
      shot.style.removeProperty('background');
      shot.style.removeProperty('outline');
      img.style.removeProperty('transition');
      img.style.removeProperty('opacity');
    }, 350);
  };
  img.addEventListener('load', arrived, { once: true });
  img.addEventListener('error', arrived, { once: true });

  const g = canvas.getContext('2d')!;
  const css = getComputedStyle(document.documentElement);
  const probe = document.createElement('span');
  probe.hidden = true;
  document.body.append(probe);
  const color = (v: string) => ((probe.style.color = `var(${v})`), getComputedStyle(probe).color);
  const ink = color('--ink');
  probe.remove();
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cw = W / cols;
  const ch = H / rows;
  g.font = `${ch * 1.05}px ${css.getPropertyValue('--font-mono')}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = ink;
  // [character, x, y, where the wave meets it, base strength]
  const cells: [string, number, number, number, number][] = [];
  grid.forEach((row, y) =>
    [...row].forEach((c, x) => {
      const top = y === 0 || y === rows - 1;
      const side = x === 0 || x === cols - 1;
      if (top || side) c = top && side ? '+' : top ? '-' : '|';
      if (c !== ' ') cells.push([c, (x + 0.5) * cw, (y + 0.5) * ch, (x / cols + y / rows) / 2, top || side ? 0.34 : 0.16]);
    }),
  );
  // The wave: across the box corner to corner in 1.4s, then again; a cell
  // brightens as it passes, from faint to about half strength.
  const draw = (t: number) => {
    g.clearRect(0, 0, W, H);
    const p = reduce ? -1 : ((t / 1400) % 1) * 1.6 - 0.3;
    for (const [c, x, y, d, a] of cells) {
      const near = Math.max(0, 1 - Math.abs(d - p) / 0.18);
      g.globalAlpha = a + 0.34 * near * near;
      g.fillText(c, x, y);
    }
  };
  const frame = (t: number) => {
    if (!running) return;
    draw(t);
    if (!reduce) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Cards marked data-reel play that recording inside their .shot. */
export function reels() {
  if (reduce) return;
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.loop = true;
  video.setAttribute('aria-hidden', 'true');
  let on: HTMLElement | null = null;
  const stop = () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    on = null;
  };
  video.addEventListener('error', () => video.hasAttribute('src') && stop());
  const play = (card: HTMLElement) => {
    if (on === card) return;
    stop();
    const shot = card.querySelector('.shot');
    if (!shot) return;
    on = card;
    video.src = card.dataset.reel!;
    shot.append(video);
    video.play().catch(() => {});
  };
  for (const card of document.querySelectorAll<HTMLElement>('[data-reel]')) {
    card.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && play(card));
    card.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && on === card && stop());
    card.addEventListener('focus', () => card.matches(':focus-visible') && play(card));
    card.addEventListener('blur', () => on === card && stop());
  }
}

/** One small label, fixed, following the pointer on a light lerp. Mouse
    only: on touch there's no cursor to follow. Styled by .cursor-tip. */
export function tip() {
  const el = document.createElement('div');
  el.className = 'cursor-tip';
  el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  let x = 0, y = 0, tx = 0, ty = 0, raf = 0, shown = false;
  const loop = () => {
    x += (tx - x) * 0.22;
    y += (ty - y) * 0.22;
    el.style.transform = `translate(${x}px, ${y}px)`;
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(loop) : 0;
  };
  const hide = () => {
    el.classList.remove('on');
    shown = false;
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const over = (e.target as Element).closest<HTMLElement>('[data-tip]');
    if (!over) return shown && hide();
    el.textContent = over.dataset.tip!;
    tx = e.clientX + 14;
    ty = e.clientY + 18;
    if (!shown || reduce) {
      x = tx;
      y = ty;
      el.style.transform = `translate(${x}px, ${y}px)`;
    }
    if (!shown) el.classList.add('on'), (shown = true);
    if (!reduce && !raf) raf = requestAnimationFrame(loop);
  });
  document.addEventListener('pointerleave', hide);
}
