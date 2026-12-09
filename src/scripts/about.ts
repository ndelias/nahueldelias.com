// /about's behaviours (src/components/home/About.astro), loaded after the
// first paint by src/pages/about.astro: the pixel circles at the pointer,
// the photos taking turns (and the held-back ones loaded), the flip, and
// the suit in pixels that fizzle away to the photo. Out of the page's HTML, which has to fit the first
// round trip for the largest paint to land in time.

import { pixelText } from './pixel-text';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// The pointer, for the pixel circles: through the name and "Get in
// touch", and the photo.
pixelText();

// Pixels in a duotone: the picture shrunk to `cols` across, each pixel's
// lightness cut to five steps between the tone's dark and light.
type RGB = number[];
const hex = (h: string): RGB => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const TONES: Record<string, [RGB, RGB]> = {
  red: [hex('#d0432a'), hex('#f2f1ed')],
  blue: [hex('#1f4c9e'), hex('#f2f1ed')],
  yellow: [hex('#1b1a18'), hex('#f6c800')],
};
const ramp = ([a, b]: [RGB, RGB], t: number) => a.map((v, j) => v + (b[j] - v) * t);
const scratch = document.createElement('canvas');
const sg = scratch.getContext('2d', { willReadFrequently: true })!;
const pixels = (cv: HTMLCanvasElement, img: HTMLImageElement, cols: number, tone: [RGB, RGB]) => {
  if (!img.complete || !img.naturalWidth) return false;
  const W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return false;
  const rows = Math.max(1, Math.round((cols * H) / W));
  scratch.width = cols; scratch.height = rows;
  // Cover the box, as object-fit does.
  const s = Math.max(cols / img.naturalWidth, rows / img.naturalHeight);
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  sg.drawImage(img, (cols - w) / 2, (rows - h) / 2, w, h);
  const d = sg.getImageData(0, 0, cols, rows), c = d.data;
  for (let p = 0; p < c.length; p += 4) {
    const l = (0.2126 * c[p] + 0.7152 * c[p + 1] + 0.0722 * c[p + 2]) / 255;
    const out = ramp(tone, Math.round(l * 4) / 4);
    c[p] = out[0]; c[p + 1] = out[1]; c[p + 2] = out[2];
  }
  sg.putImageData(d, 0, 0);
  if (cv.width !== W * 2) { cv.width = W * 2; cv.height = H * 2; }
  const g = cv.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(scratch, 0, 0, cols, rows, 0, 0, cv.width, cv.height);
  return true;
};

// The photos take turns, held while the pointer is on them; a click moves
// to the next. Each arrives as big pixels in its own duotone that sharpen
// into the photo.
const fig = document.querySelector<HTMLElement>('[data-portrait]');
// The held-back photos: this runs after load, so now.
const release = () => {
  for (const img of fig?.querySelectorAll<HTMLImageElement>('img[data-src]') ?? []) {
    img.srcset = img.dataset.srcset ?? '';
    img.src = img.dataset.src!;
    img.removeAttribute('data-src');
    img.removeAttribute('data-srcset');
  }
};
release();
if (fig) {
  const frame = fig.querySelector<HTMLButtonElement>('.frame')!;
  const shots = [...fig.querySelectorAll<HTMLImageElement>('.shot')];
  const lens = fig.querySelector<HTMLImageElement>('.lens')!;
  const canvas = fig.querySelector('canvas')!;
  let i = 0, timer = 0, step = 0;
  const root = fig.closest<HTMLElement>('.ab')!;
  const swap = (to: number) => {
    shots[i].classList.remove('on');
    i = (to + shots.length) % shots.length;
    shots[i].classList.add('on');
    fig.dataset.tone = shots[i].dataset.tone;
    lens.dataset.tone = shots[i].dataset.tone;
    lens.src = shots[i].currentSrc || shots[i].src;
    root.style.setProperty('--tone', `var(--${{ red: 'art-red', blue: 'art-blue', yellow: 'yellow' }[shots[i].dataset.tone!]})`);
    fig.classList.remove('turn');
    void fig.offsetWidth;
    fig.classList.add('turn');
  };
  // A change: the photo breaks into pixels and the next one sharpens out
  // of them, quickly (about a third of a second in all).
  const OUT = [34, 16, 8, 5], IN = [5, 8, 16, 34];
  const toneOf = (img: HTMLImageElement) => TONES[img.dataset.tone!];
  const show = (to: number, quiet = false) => {
    clearTimeout(step);
    if (quiet || reduce) {
      delete fig.dataset.px;
      return swap(to);
    }
    const from = shots[i];
    let s = 0;
    const into = () => {
      if (s < IN.length && pixels(canvas, shots[i], IN[s], toneOf(shots[i]))) {
        s++;
        step = window.setTimeout(into, 35);
      } else delete fig.dataset.px;
    };
    const out = () => {
      if (s < OUT.length && pixels(canvas, from, OUT[s], toneOf(from))) {
        fig.dataset.px = '';
        s++;
        step = window.setTimeout(out, 35);
      } else {
        swap(to);
        s = 0;
        into();
      }
    };
    out();
  };
  // The flip: six photos flick past at their own tilts, a slice of each
  // knocked sideways, then it lands on the next one.
  let flipping = false;
  const flip = () => {
    if (flipping || reduce) return show(i + 1);
    flipping = true;
    clearTimeout(step);
    delete fig.dataset.px;
    fig.classList.add('flipping');
    const to = i + 1;
    let k = 0;
    const rnd = (a: number, b: number) => (a + Math.random() * (b - a)).toFixed(1);
    const tick = () => {
      if (k < 6) {
        show(to + 1 + k, true);
        fig.style.setProperty('--flip-tilt', `${rnd(-9, 5)}deg`);
        fig.style.setProperty('--s1', `${rnd(20, 60)}%`);
        fig.style.setProperty('--s2', `${rnd(15, 40)}%`);
        fig.style.setProperty('--sx', `${rnd(-18, 18)}px`);
        k++;
        window.setTimeout(tick, 75);
      } else {
        fig.classList.remove('flipping');
        show(to, true);
        flipping = false;
      }
    };
    tick();
  };
  lens.src = shots[0].currentSrc || shots[0].src;
  shots[0].addEventListener('load', () => (lens.src = shots[0].currentSrc), { once: true });
  const play = () => {
    clearInterval(timer);
    if (!reduce) timer = window.setInterval(() => !document.hidden && show(i + 1), 3800);
  };
  frame.addEventListener('click', flip);
  fig.addEventListener('pointerenter', (e) => {
    clearInterval(timer);
    if (e.pointerType === 'mouse') flip();
  });
  fig.addEventListener('pointerleave', play);
  // Shots after the first load lazily: fetch them once the page is idle.
  requestIdleCallback?.(() => shots.forEach((s) => (s.loading = 'eager')));
  play();
}

// The suit, as pixel art in the blue duotone. Pointed at, the pixels
// fizzle away to the photo under them, nearest the pointer first and the
// rest in a scatter, all gone in under a second; left, they fizzle back,
// the far ones first. Under reduced motion they go and come at once.
const px = document.querySelector<HTMLElement>('[data-pixel]');
if (px) {
  const COLS = 36, IN = 900, OUT = 600;
  const img = px.querySelector('img')!;
  const cv = px.querySelector('canvas')!;
  const grid = document.createElement('canvas');
  const gg = grid.getContext('2d')!;
  let base: ImageData | null = null;
  let rank = new Float32Array(0);
  let p = 0, goal = 0, last = 0, raf = 0;
  const draw = () => {
    if (!base) return;
    const frame = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
    for (let k = 0; k < rank.length; k++) if (rank[k] < p) frame.data[k * 4 + 3] = 0;
    gg.putImageData(frame, 0, 0);
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(grid, 0, 0, cv.width, cv.height);
  };
  const render = () => {
    if (!pixels(cv, img, COLS, TONES.blue)) return;
    grid.width = scratch.width; grid.height = scratch.height;
    base = sg.getImageData(0, 0, grid.width, grid.height);
    if (rank.length !== grid.width * grid.height) rank = new Float32Array(grid.width * grid.height).map(() => Math.random());
    draw();
  };
  const tick = (t: number) => {
    const dt = last ? t - last : 16;
    last = t;
    p = goal > p ? Math.min(goal, p + dt / IN) : Math.max(goal, p - dt / OUT);
    draw();
    raf = p === goal ? 0 : requestAnimationFrame(tick);
  };
  const to = (g: number) => {
    goal = g;
    if (reduce) { p = g; draw(); return; }
    if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
  };
  px.addEventListener('pointerenter', (e) => {
    // A fresh order from where the pointer came in, if the pixels are all
    // back: the distance to it, roughened so the edge breaks up.
    if (p === 0 && base) {
      const r = px.getBoundingClientRect();
      const cx = ((e.clientX - r.left) / r.width) * base.width, cy = ((e.clientY - r.top) / r.height) * base.height;
      const far = Math.hypot(base.width, base.height);
      const key = new Float32Array(rank.length).map((_, k) => Math.hypot((k % base!.width) + 0.5 - cx, Math.floor(k / base!.width) + 0.5 - cy) / far + Math.random() * 0.35);
      const order = [...key.keys()].sort((a, b) => key[a] - key[b]);
      order.forEach((k, i) => (rank[k] = i / order.length));
    }
    to(1);
  });
  px.addEventListener('pointerleave', () => to(0));
  img.loading = 'eager';
  img.complete ? render() : img.addEventListener('load', render, { once: true });
  addEventListener('resize', render);
}

