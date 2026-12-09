// The motion globe: a flat grid of tiles seen through a fisheye. The grid
// wraps both ways, so it pans forever. A point a distance d out on the flat
// grid lands tanh(d) radii from the middle, so the whole endless sheet fits
// inside the circle: rows bend more the farther they are from the middle
// (the top ones bow up, the bottom ones down), and toward the rim tiles
// crowd into a ring of small chips, which is what makes it read as a ball.
// Each tile is scaled by how much the lens squeezes there (sech² d), the
// same as the space round it squeezes along the radius and less than it
// squeezes across, so the gap between neighbours never closes.
//
// It drifts on its own. Scrolling (wheel or trackpad: up, left, or right;
// down scrolls the page on to the footer; a finger the same way round:
// pushed up it takes the page on to the footer, any other way it turns
// the globe, and with the page scrolled, down brings the globe back) and
// dragging, from anywhere on the globe and tiles included, move it, and a
// throw keeps its speed, easing back to the drift. Pointing at a tile frames
// it and stops the drift. A click (not a drag) picks a tile: it stays framed
// and the globe turns to bring it to the middle. A click on the picked tile
// opens the piece itself, live, to try. While a tile is picked it's the only one playing. Otherwise the
// tiles across the front play their loops; out toward the rim a
// loop slows, and it stops only near the edge. With reduced motion there's
// no drift and no loops; scrolling and dragging still work.

import { COLS, ROWS } from './spread';
// Grid steps on the flat sheet, in lens units (1 = where tanh starts to bend
// hard). About three tiles from the middle to the rim either way.
const STEP_X = 0.7;
const STEP_Y = 0.6;
// A 4:3 tile's width at full size, in steps; the rest is gap.
const FILL = 0.7;
// Tiles come in a few shapes, all of about the same area (portrait,
// square, 4:3, landscape), and a few sizes, so the sheet isn't a uniform
// grid. A piece has one shape, the same on every copy of it, so nothing
// changes shape as the globe turns: the pieces whose moving parts run
// tallest get the tall tiles, the widest the wide ones. Every recording is
// 4:3, and none is ever cut off: each carries the box its moving parts cover
// (data-box, from scripts/loop-boxes.mjs), and its tile zooms in as far as
// that box still fits, filling round it with the piece's own background. A
// piece that uses its whole frame keeps a 4:3 tile.
const SHAPES = [0.75, 0.8, 1, 1.2, 4 / 3, 1.6]; // tallest to widest
const SIZES = [1, 0.9, 1, 0.8, 0.95, 1, 0.86];
// A tile's size follows how hard the lens squeezes where it is (sech² d),
// which keeps the whole disc filled out to a ring of small tiles at the
// rim, the ball's edge. Near the middle it's boosted, so the middle tiles
// are clearly the biggest and the first ring already reads as smaller.
const BOOST = 0.42; // how much bigger the very middle is
const BOOST_REACH = 0.6; // how far out the boost lasts, in lens units
// Smaller than this (a share of a full-size tile), a tile isn't drawn.
const TINY = 0.03;
function sizeAt(d: number) {
  const th = Math.tanh(d);
  return (1 - th * th) * (1 + BOOST * Math.exp(-((d / BOOST_REACH) ** 2)));
}
const DRIFT = { x: 0.08, y: 0.02 }; // grid steps per second
const EASE_BACK = 0.9; // seconds for a throw to settle into the drift
// Lens scale above PLAY_AT: load and play the loop, at full speed above
// FULL_AT and slowing below it; under PAUSE_AT it stops.
const PLAY_AT = 0.3;
const PAUSE_AT = 0.24;
const FULL_AT = 0.6;
const SLOWEST = 0.2; // the playback rate a loop slows to before it stops
const CENTRE_IN = 0.16; // seconds: how quickly a picked tile comes to the middle

const root = document.querySelector<HTMLElement>('[data-globe]');
if (root) start(root);

function start(globe: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const list = globe.querySelector('ul')!;
  const originals = [...list.querySelectorAll<HTMLElement>('[data-tile]')];

  // Fill every slot on the grid. The first copy of each piece stays in the
  // tab order; repeats are only there to be looked at.
  // `seen`, `op`, and `z` are what was last written, so a frame only writes
  // what changed.
  // `img` is the still; `video`, the recording, is made when the tile first
  // plays (`src`), and laid over it the same way (`fit`).
  type Tile = { el: HTMLElement; img: HTMLImageElement; video: HTMLVideoElement | null; src: string; fit: Partial<CSSStyleDeclaration>; u: number; v: number; a: number; k: number; w: number; h: number; box: number[]; playing: boolean; rate: number; seen?: boolean; op?: string; z?: string };
  const tiles: Tile[] = [];
  const boxOf = (el: HTMLElement) => (el.dataset.box ?? '0 0 1 1').split(' ').map(Number);
  const shapeOf = new Map<number, number>();
  const ranked = originals
    .map((el, n) => ({ n, box: boxOf(el) }))
    .filter(({ box }) => box[2] * box[3] <= 0.85)
    .sort((p, q) => (p.box[2] * 4) / (p.box[3] * 3) - (q.box[2] * 4) / (q.box[3] * 3));
  ranked.forEach(({ n }, i) => shapeOf.set(n, SHAPES[Math.floor((i * SHAPES.length) / ranked.length)]));
  // Which piece goes in each slot: worked out at build time (spread.ts),
  // the same on every load.
  const order = (list.dataset.order ?? '').split(' ').map(Number);
  const used = new Set<number>();
  order.forEach((n, slot) => {
    const first = !used.has(n);
    used.add(n);
    const el = first ? originals[n] : (originals[n].cloneNode(true) as HTMLElement);
    if (!first) {
      el.setAttribute('aria-hidden', 'true');
      el.querySelector('a')!.tabIndex = -1;
    }
    list.append(el);
    const col = slot % COLS;
    const row = Math.floor(slot / COLS);
    // Odd rows sit half a step over, like bricks.
    const box = boxOf(el);
    const a = shapeOf.get(n) ?? 4 / 3;
    const k = SIZES[(slot * 5 + row) % SIZES.length];
    tiles.push({ el, img: el.querySelector<HTMLImageElement>('.media')!, video: null, src: el.dataset.video!, fit: {}, u: col + (row % 2) * 0.5, v: row, a, k, w: 0, h: 0, box, playing: false, rate: 1 });
  });

  // The sphere's radius on screen, and a tile's size at the middle.
  let size = { w: 0, h: 0, r: 0, top: 0 };
  const measure = () => {
    const b = globe.getBoundingClientRect();
    // Clear of the header, centered in the room below it.
    // (Measured from the globe's own top, so it holds with the page scrolled.)
    const head = Math.max(0, (document.querySelector('header')?.getBoundingClientRect().bottom ?? 0) - b.top);
    const r = Math.max(140, Math.min(b.width * 0.47, (b.height - head) * 0.5));
    size = { w: b.width, h: b.height, r, top: head / 2 };
    // Every shape has the area of a 4:3 tile this wide, times its size.
    const base = r * STEP_X * FILL;
    for (const t of tiles) {
      const area = base * base * 0.75 * t.k * t.k;
      t.w = Math.round(Math.sqrt(area * t.a));
      t.h = Math.round(Math.sqrt(area / t.a));
      t.el.style.width = `${t.w}px`;
      t.el.style.height = `${t.h}px`;
      fitVideo(t);
    }
  };
  measure();
  new ResizeObserver(measure).observe(globe);
  // Screen pixels per grid step at the middle: how far a drag or a scroll
  // has to go to move the grid one tile.
  // The recording in its tile: as big as it can be with its box still
  // wholly inside (and no bigger than it takes to cover the tile), the box
  // centred, and the recording slid back over any edge it would leave bare.
  function fitVideo(t: Tile) {
    const [bx, by, bw, bh] = t.box;
    const s = Math.min(Math.max(t.w, (t.h * 4) / 3), t.w / bw, (t.h * 4) / 3 / bh);
    const vw = s;
    const vh = (s * 3) / 4;
    const place = (room: number, length: number, mid: number) => {
      const at = room / 2 - mid * length;
      return length >= room ? Math.min(0, Math.max(room - length, at)) : at;
    };
    const st: Partial<CSSStyleDeclaration> = (t.fit = {});
    st.width = `${vw.toFixed(1)}px`;
    st.height = `${vh.toFixed(1)}px`;
    st.left = `${place(t.w, vw, bx + bw / 2).toFixed(1)}px`;
    st.top = `${place(t.h, vh, by + bh / 2).toFixed(1)}px`;
    // Where the tile is bigger than the recording, its edges fade into the
    // background instead of meeting it at a line (the two can be a shade
    // apart). The fade stays in the empty margin, clear of the piece.
    const fade = (gap: boolean, margin: number, length: number) =>
      gap ? Math.max(0, Math.min(0.12 * length, 0.8 * margin * length)) : 0;
    const l = fade(vw < t.w - 0.5, bx, vw);
    const r = fade(vw < t.w - 0.5, 1 - bx - bw, vw);
    const top = fade(vh < t.h - 0.5, by, vh);
    const bottom = fade(vh < t.h - 0.5, 1 - by - bh, vh);
    st.maskImage =
      l || r || top || bottom
        ? `linear-gradient(to right, transparent, #000 ${l.toFixed(1)}px, #000 calc(100% - ${r.toFixed(1)}px), transparent), ` +
          `linear-gradient(to bottom, transparent, #000 ${top.toFixed(1)}px, #000 calc(100% - ${bottom.toFixed(1)}px), transparent)`
        : '';
    st.maskComposite = 'intersect';
    Object.assign(t.img.style, st);
    if (t.video) Object.assign(t.video.style, st);
  }

  const pitch = () => ({ x: size.r * STEP_X, y: size.r * STEP_Y });

  // Where the grid has panned to (in steps), and how fast it's moving.
  const at = { x: 0, y: 0 };
  const drift = reduce ? { x: 0, y: 0 } : DRIFT;
  // The loops wait until the page has loaded and a moment more: the stills
  // paint first, and the recordings (a few hundred KB each) don't compete
  // with them for the connection.
  let looping = false;
  const settle = () => setTimeout(() => (looping = true), 1000);
  if (document.readyState === 'complete') settle();
  else addEventListener('load', settle, { once: true });
  const speed = { ...drift };
  let held = false;
  let quietUntil = 0; // after a scroll, the drift waits a moment
  // A mouse resting on a tile slows the drift to a stop, so the tile holds
  // still to be clicked.
  let resting = false;
  globe.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'mouse') resting = !!(e.target as Element).closest('[data-tile]');
  });
  globe.addEventListener('pointerleave', () => (resting = false));

  // The picked tile, and where the grid is turning to bring it to the middle.
  let picked: Tile | null = null;
  let aim: { x: number; y: number } | null = null;
  function pick(t: Tile | null) {
    picked?.el.classList.remove('picked');
    picked = t;
    aim = null;
    if (!t) return;
    t.el.classList.add('picked');
    aim = { x: at.x + wrap(t.u - at.x, COLS), y: at.y + wrap(t.v - at.y, ROWS) };
    speed.x = 0;
    speed.y = 0;
  }

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (picked) {
      // Held in the middle while it's picked: no drift.
      if (aim && !held) {
        const k = reduce ? 1 : 1 - Math.exp(-dt / CENTRE_IN);
        at.x += (aim.x - at.x) * k;
        at.y += (aim.y - at.y) * k;
      }
    } else if (!held && now > quietUntil) {
      const k = 1 - Math.exp(-dt / (EASE_BACK / 3));
      const to = resting ? 0 : 1;
      speed.x += (drift.x * to - speed.x) * k;
      speed.y += (drift.y * to - speed.y) * k;
      at.x += speed.x * dt;
      at.y += speed.y * dt;
    }
    place();
    requestAnimationFrame(frame);
  };

  // The shortest way round: an offset in [-n/2, n/2).
  const wrap = (d: number, n: number) => d - n * Math.floor(d / n + 0.5);

  // Loops started this frame: one at most, so a dozen starting together
  // (when the loops begin, or after a fling) don't land in one long frame.
  let starts = 0;
  function place() {
    starts = 0;
    const cx = size.w / 2;
    const cy = size.h / 2 + size.top;
    for (const t of tiles) {
      // Where the tile sits on the flat sheet, from the middle.
      const dx = wrap(t.u - at.x, COLS) * STEP_X;
      const dy = wrap(t.v - at.y, ROWS) * STEP_Y;
      const d = Math.hypot(dx, dy);
      const th = Math.tanh(d);
      const scale = sizeAt(d);
      if (scale < TINY) {
        if (t.seen !== false) t.el.style.visibility = 'hidden';
        t.seen = false;
        pause(t);
        continue;
      }
      // Through the lens: the same direction, tanh(d) radii out.
      const out = d ? (size.r * th) / d : size.r;
      const x = cx + dx * out - t.w / 2;
      const y = cy + dy * out - t.h / 2;
      if (t.seen !== true) t.el.style.visibility = 'visible';
      t.seen = true;
      t.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      // Washed out toward the rim, and faded in at the very edge.
      const wash = 0.35 + 0.65 * Math.min(1, scale / 0.3);
      const edge = Math.min(1, (scale - TINY) / TINY);
      const op = (wash * edge).toFixed(2);
      if (op !== t.op) t.el.style.opacity = t.op = op;
      const z = String(Math.round(scale * 100));
      if (z !== t.z) t.el.style.zIndex = t.z = z;
      // A picked tile is the only one playing, at full speed; let go, the
      // rest pick up again.
      if (picked) {
        if (t === picked && !reduce) play(t, 1);
        else pause(t);
      } else if (!reduce && looping && scale > PLAY_AT) play(t, scale);
      else if (scale < PAUSE_AT) pause(t);
      else if (t.playing) slow(t, scale);
    }
  }

  // Out toward the rim a loop slows, so it eases to a stop rather than
  // cutting out.
  function slow(t: Tile, scale: number) {
    const p = Math.max(0, Math.min(1, (scale - PAUSE_AT) / (FULL_AT - PAUSE_AT)));
    const rate = Math.round((SLOWEST + (1 - SLOWEST) * p * p * (3 - 2 * p)) * 20) / 20;
    if (rate !== t.rate) {
      t.rate = rate;
      if (t.video) t.video.playbackRate = rate;
    }
  }

  // The colour round a recording is read off the picture itself, its
  // top-left corner, the way the browser draws it: first the still, then the
  // video once it has a frame (decoded video can land a shade off the still,
  // and any difference would show as a band). Shared by every copy of it.
  const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const bgs = new Map<string, string>();
  function corner(img: CanvasImageSource, w: number) {
    const k = w / 160;
    ink.drawImage(img, 1 * k, 1 * k, 2 * k, 2 * k, 0, 0, 1, 1);
    const [r, g, b] = ink.getImageData(0, 0, 1, 1).data;
    return `rgb(${r} ${g} ${b})`;
  }
  // Reading a frame back off the GPU is slow on a slow phone, so samples
  // wait their turn: one at a time, when the page is idle, never inside a
  // frame of the globe.
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 500 }) : setTimeout(cb, 16));
  const samples: (() => void)[] = [];
  function later(job: () => void) {
    samples.push(job);
    if (samples.length === 1) idle(drain);
  }
  function drain() {
    samples.shift()?.();
    if (samples.length) idle(drain);
  }
  function paint(key: string, colour: string) {
    bgs.set(key, colour);
    for (const t of tiles) if (t.src === key) t.el.style.setProperty('--bg', colour);
  }
  function sample() {
    for (const key of new Set(tiles.map((t) => t.src))) {
      const still = new Image();
      still.onload = () => later(() => !bgs.has(key) && paint(key, corner(still, still.naturalWidth)));
      still.src = tiles.find((t) => t.src === key)!.img.dataset.still!;
    }
  }

  function play(t: Tile, scale: number) {
    slow(t, scale);
    if (t.playing || starts++ > 0) return;
    t.playing = true;
    if (!t.video) {
      const v = (t.video = document.createElement('video'));
      v.className = 'media';
      v.muted = v.loop = v.playsInline = true;
      v.setAttribute('aria-hidden', 'true');
      Object.assign(v.style, t.fit);
      v.src = t.src;
      v.defaultPlaybackRate = v.playbackRate = t.rate;
      v.addEventListener('loadeddata', () => later(() => paint(t.src, corner(v, v.videoWidth))), { once: true });
      t.img.after(v);
    }
    // A refused play (the tab is in the background) is tried again on the
    // next frame it's due, rather than left marked as playing.
    t.video.play().catch(() => (t.playing = false));
  }
  // Back from the background, where the browser paused the loops (and may
  // have dropped their frames): start the ones that should be running.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    for (const t of tiles) if (t.playing) t.video?.play().catch(() => (t.playing = false));
  });
  function pause(t: Tile) {
    if (!t.playing) return;
    t.playing = false;
    t.video?.pause();
  }

  // Scrolling moves it: the way the wheel or the fingers go, like a page.
  // Up, left, and right turn the globe; down scrolls the page on to the
  // footer, and with the page scrolled, up brings it back first.
  globe.addEventListener(
    'wheel',
    (e) => {
      if (dialog.open) return;
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? size.h : 1;
      const p = pitch();
      // Shift turns a plain wheel sideways.
      const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      const dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
      const vertical = Math.abs(dy) > Math.abs(dx);
      if (vertical && (dy > 0 || scrollY > 0)) return;
      e.preventDefault();
      pick(null);
      at.x += (dx * k) / p.x;
      at.y += (dy * k) / p.y;
      speed.x = 0;
      speed.y = 0;
      quietUntil = performance.now() + 600;
    },
    { passive: false },
  );

  // Dragging moves it, from anywhere, tiles included. A press that barely
  // moves is a click on the tile. A finger (touch-action: none on the
  // globe; Safari can't be told to scroll one way only) that sets off up,
  // or down with the page scrolled, moves the page instead, as the wheel
  // does: it follows the finger, then settles at the footer or back on
  // the globe, the way it was last going.
  let down: { x: number; y: number; t: number; moved: boolean; page?: boolean; last?: number } | null = null;
  const settlePage = (dir: number) =>
    scrollTo({ top: dir < 0 ? document.documentElement.scrollHeight : 0, behavior: reduce ? 'instant' : 'smooth' });
  globe.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    held = true;
    speed.x = 0;
    speed.y = 0;
  });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) > 5) {
      down.moved = true;
      pick(null);
      globe.classList.add('dragging');
      globe.setPointerCapture(e.pointerId);
      down.page = e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) && (dy < 0 || scrollY > 0);
    }
    if (!down.moved) return;
    if (down.page) {
      scrollBy(0, -dy);
      if (dy) down.last = dy;
      down.x = e.clientX;
      down.y = e.clientY;
      return;
    }
    const now = performance.now();
    const dt = Math.max(0.008, (now - down.t) / 1000);
    const p = pitch();
    const sx = -dx / p.x;
    const sy = -dy / p.y;
    at.x += sx;
    at.y += sy;
    // The throw: the latest movement's speed, smoothed.
    speed.x = speed.x * 0.6 + (sx / dt) * 0.4;
    speed.y = speed.y * 0.6 + (sy / dt) * 0.4;
    down.x = e.clientX;
    down.y = e.clientY;
    down.t = now;
  });
  const release = (e: PointerEvent) => {
    if (!down) return;
    if (down.page) {
      settlePage(down.last ?? 0);
      globe.classList.remove('dragging');
      held = false;
      setTimeout(() => (down = null));
      return;
    }
    // Still for a moment before letting go: no throw.
    if (e.type === 'pointercancel' || performance.now() - down.t > 80) {
      speed.x = 0;
      speed.y = 0;
    }
    held = false;
    globe.classList.remove('dragging');
    setTimeout(() => (down = null));
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);

  // A click (not a drag) opens the piece, live, over the globe, which stops
  // while it's open. Esc or a click outside it closes it.
  const dialog = document.querySelector<HTMLDialogElement>('[data-open]')!;
  const view = dialog.querySelector<HTMLElement>('[data-view]')!;
  const frameEl = dialog.querySelector<HTMLIFrameElement>('[data-frame]')!;
  const fit = () => view.style.setProperty('--k', String(view.clientWidth / 640));
  new ResizeObserver(fit).observe(view);
  globe.addEventListener('click', (e) => {
    e.preventDefault();
    if (down?.moved) return;
    const tile = (e.target as HTMLElement).closest<HTMLElement>('[data-tile]');
    // A click on the globe between tiles lets the picked one go.
    if (!tile) return pick(null);
    // The first click picks it and brings it to the middle; the next opens it.
    if (picked?.el !== tile) return pick(tiles.find((t) => t.el === tile) ?? null);
    // No caption under it: the cheetah names itself, and the rest are left
    // unlabelled, as art. The frame carries the name for screen readers.
    const link = tile.querySelector('a')!;
    frameEl.title = link.getAttribute('aria-label')!;
    frameEl.src = link.getAttribute('href')!;
    held = true;
    dialog.showModal();
    fit();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && picked && !dialog.open) pick(null);
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  // Once the piece has been clicked, keys go to its frame, not this page:
  // Esc there closes it too. (The frame is this site, so it can be heard.)
  frameEl.addEventListener('load', () => {
    frameEl.contentWindow?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') dialog.close();
    });
  });
  dialog.addEventListener('close', () => {
    frameEl.removeAttribute('src');
    held = false;
  });

  // Placed now, not a frame from now: the first paint after this script
  // already has the globe.
  place();
  requestAnimationFrame(frame);
  // The stills: the middle tile's is in the page, preloaded; the rest are
  // asked for once the page has loaded (that still included) and two frames
  // more, so its paint is out before they queue for the connection. Until
  // then a tile shows its piece's background colour.
  const rest = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        for (const t of tiles) if (!t.img.getAttribute('src')) t.img.src = t.img.dataset.still!;
        sample();
      }),
    );
  if (document.readyState === 'complete') rest();
  else addEventListener('load', rest, { once: true });
}

export {};
