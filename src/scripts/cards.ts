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
 *  scripts/card-grids.mjs) drawn faint and still, a soft wave brightening
 *  the characters as it crosses, until the frame fades in over it. Nothing
 *  is random, so nothing flickers. It only fills the wait: a frame that
 *  arrives within a beat (the cache) just shows, and the frame never waits
 *  on the wave. Under reduced motion the box is still. `slow` holds each
 *  frame back that many ms (the lab, to see it on a fast connection). */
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
    // complete: here already, or failed. Either way there's nothing to
    // wait for, and a frame that comes within the beat shows with no box.
    if (!img.complete) setTimeout(() => img.complete || loading(img, grid), BEAT);
  }
}

const BEAT = 80;

interface Grid {
  cols: number;
  rows: number;
  grid: string[];
}

function loading(img: HTMLImageElement, { cols, rows, grid }: Grid) {
  const shot = img.parentElement!;
  const W = shot.clientWidth;
  const H = shot.clientHeight;
  // A card with no size (hidden) keeps its fill: there's no box to draw.
  if (!W || !H) return;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', transition: 'opacity 0.3s var(--ease)' });
  img.style.opacity = '0';
  // The box itself is characters too: the card's fill and edge give way to
  // a border drawn on the grid's outer ring, until the frame is in.
  shot.style.background = shot.style.outline = 'none';
  shot.prepend(canvas);
  let running = true;
  let seen = false;
  // The pending frame, if any: at most one loop per card.
  let raf = 0;
  const io = new IntersectionObserver(([e]) => {
    const was = seen;
    seen = e.isIntersecting;
    if (seen && !was && running && !reduce && !raf) raf = requestAnimationFrame(frame);
  });
  io.observe(shot);
  // Once, on load or error, whichever comes. A frame that fails still hands
  // the card back its fill and edge.
  const arrived = () => {
    if (!running) return;
    running = false;
    io.disconnect();
    img.removeEventListener('load', arrived);
    img.removeEventListener('error', arrived);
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
  img.addEventListener('load', arrived);
  img.addEventListener('error', arrived);

  const probe = document.createElement('span');
  probe.hidden = true;
  document.body.append(probe);
  probe.style.color = 'var(--ink)';
  const ink = getComputedStyle(probe).color;
  probe.remove();
  const dpr = Math.min(2, devicePixelRatio || 1);
  const cw = W / cols;
  const ch = H / rows;
  const font = `${ch * 1.05}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-mono')}`;
  const pen = (c: HTMLCanvasElement) => {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    Object.assign(g, { font, textAlign: 'center', textBaseline: 'middle', fillStyle: ink });
    return g;
  };
  const g = pen(canvas);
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
  // The still box, drawn once and copied each frame (and shown at once, so
  // a card scrolled to finds it there); again once the mono font is in.
  const base = document.createElement('canvas');
  const paint = () => {
    const b = pen(base);
    for (const [c, x, y, , a] of cells) {
      b.globalAlpha = a;
      b.fillText(c, x, y);
    }
    draw(-1);
  };
  paint();
  document.fonts?.load(font).then(() => running && paint(), () => {});
  // The wave: across the box corner to corner in 1.4s, then again; a cell
  // brightens as it passes, from faint to about half strength. Only the
  // cells near it are drawn again, over the still box (same ink, so the
  // strengths add up as if drawn once).
  function draw(p: number) {
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);
    g.drawImage(base, 0, 0, W, H);
    if (p < -0.5) return;
    for (const [c, x, y, d, a] of cells) {
      const near = 1 - Math.abs(d - p) / 0.18;
      if (near <= 0) continue;
      g.globalAlpha = (0.34 * near * near) / (1 - a);
      g.fillText(c, x, y);
    }
  }
  // Drawn while the card is on screen.
  function frame(t: number) {
    raf = 0;
    if (!running || !seen) return;
    draw(((t / 1400) % 1) * 1.6 - 0.3);
    raf = requestAnimationFrame(frame);
  }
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
  // Where the pointer last was: scrolling moves the page under a still
  // pointer, and the tip goes once it's no longer over what it names.
  let px = -1, py = -1;
  addEventListener(
    'scroll',
    () => shown && !document.elementFromPoint(px, py)?.closest('[data-tip]') && hide(),
    { passive: true },
  );
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX;
    py = e.clientY;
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
