// The motion globe: tiles on a sphere seen from the front. Each tile sits
// at a longitude and latitude on a grid that wraps all the way around, so
// the globe can turn forever. A tile's size and opacity follow how much it
// faces the viewer: big in the middle, shrinking to nothing at the rim.
//
// It turns on its own (drift). Dragging spins it, and on release it keeps
// the throw's speed, easing back to the drift. Only tiles near the front
// load and play their loop; the rest show a still. With reduced motion
// there's no drift and no loops, and dragging still works.

const COLS = 14; // around the equator; about half face the viewer
const ROWS = 16; // pole to pole and back, so latitude wraps too
const DRIFT = { lon: 0.1, lat: 0.025 }; // radians per second
const EASE_BACK = 0.9; // seconds for a throw to settle into the drift
// How fast tiles shrink away from the middle: size is facing^FALLOFF, so
// the middle ones are large and the edges small, like a fisheye lens.
const FALLOFF = 2.4;
const PLAY_AT = 0.8; // facing more than this: load and play the loop (the few in the middle)
const PAUSE_AT = 0.7;

const root = document.querySelector<HTMLElement>('[data-globe]');
if (root) start(root);

function start(globe: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const list = globe.querySelector('ul')!;
  const originals = [...list.querySelectorAll<HTMLElement>('[data-tile]')];

  // Fill every slot on the grid. The first copy of each piece stays in the
  // tab order; repeats are only there to be looked at.
  const tiles: { el: HTMLElement; video: HTMLVideoElement; lon: number; lat: number; playing: boolean }[] = [];
  const order = spread(originals.length, COLS, ROWS);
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
    // Odd rows sit half a column over, like bricks.
    tiles.push({
      el,
      video: el.querySelector('video')!,
      lon: ((col + (row % 2) * 0.5) / COLS) * Math.PI * 2,
      lat: (row / ROWS) * Math.PI * 2,
      playing: false,
    });
  });

  let size = { w: 0, h: 0, r: 0 };
  const measure = () => {
    const b = globe.getBoundingClientRect();
    // The globe's radius. It keeps clear of the header by the same margin
    // top and bottom, so it sits centered with room around it; the outer
    // tiles reach a little past the radius, hence 0.45 and 0.4, not 0.5.
    const head = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    const room = b.height - 2 * (head + 28);
    const r = Math.max(120, Math.min(b.width * 0.42, room * 0.54));
    size = { w: b.width, h: b.height, r };
    // A tile at the center is larger than its share of the equator; its
    // neighbors shrink fast enough (FALLOFF) that they never overlap it.
    globe.style.setProperty('--tile-w', `${Math.round(r * 0.46)}px`);
  };
  measure();
  new ResizeObserver(measure).observe(globe);

  // Where the globe has turned to, and how fast it's turning.
  const at = { lon: 0, lat: -0.2 };
  const drift = reduce ? { lon: 0, lat: 0 } : DRIFT;
  const speed = { ...drift };
  let held = false;
  // The tile picked with a click: the globe turns it to the middle and holds
  // it there, lifted, until a drag or Esc lets go.
  type Tile = (typeof tiles)[number];
  let picked: Tile | null = null;
  let turn: { from: { lon: number; lat: number }; to: { lon: number; lat: number }; start: number } | null = null;
  const TURN_MS = 750;
  const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (turn) {
      const p = reduce ? 1 : Math.min(1, (now - turn.start) / TURN_MS);
      const e = easeOut(p);
      at.lon = turn.from.lon + (turn.to.lon - turn.from.lon) * e;
      at.lat = turn.from.lat + (turn.to.lat - turn.from.lat) * e;
      if (p >= 1) turn = null;
    } else if (!held && !picked) {
      // Ease the speed back toward the drift.
      const k = 1 - Math.exp(-dt / (EASE_BACK / 3));
      speed.lon += (drift.lon - speed.lon) * k;
      speed.lat += (drift.lat - speed.lat) * k;
      at.lon += speed.lon * dt;
      at.lat += speed.lat * dt;
    }
    place();
    requestAnimationFrame(frame);
  };

  const wrap = (a: number) => {
    const t = Math.PI * 2;
    return ((((a + Math.PI) % t) + t) % t) - Math.PI;
  };

  function place() {
    const tileW = parseFloat(getComputedStyle(globe).getPropertyValue('--tile-w')) || 240;
    const tileH = (tileW * 3) / 4;
    for (const t of tiles) {
      const lon = wrap(t.lon + at.lon);
      const lat = wrap(t.lat + at.lat);
      // Only the front: both angles within a quarter turn.
      const cl = Math.cos(lon);
      const cp = Math.cos(lat);
      const face = cl > 0 && cp > 0 ? cl * cp : 0;
      if (face <= 0.12) {
        t.el.style.visibility = 'hidden';
        pause(t);
        continue;
      }
      const x = size.w / 2 + size.r * Math.sin(lon) * cp - tileW / 2;
      const y = size.h / 2 - size.r * Math.sin(lat) - tileH / 2;
      const lift = t === picked ? 1.16 : 1;
      const scale = Math.pow(face, FALLOFF) * lift;
      t.el.style.visibility = 'visible';
      t.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      t.el.style.opacity = String(Math.min(1, face * 2.2).toFixed(3));
      t.el.style.zIndex = String(t === picked ? 200 : Math.round(face * 100));
      if (!reduce && face > PLAY_AT) play(t);
      else if (face < PAUSE_AT) pause(t);
    }
  }

  function play(t: (typeof tiles)[number]) {
    if (t.playing) return;
    t.playing = true;
    if (!t.video.src) t.video.src = t.video.dataset.src!;
    t.video.play().catch(() => {});
  }
  function pause(t: (typeof tiles)[number]) {
    if (!t.playing) return;
    t.playing = false;
    t.video.pause();
  }

  // Drag to spin. A press that barely moves is a click on the tile.
  let down: { x: number; y: number; t: number; moved: boolean } | null = null;
  globe.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    held = true;
    speed.lon = 0;
    speed.lat = 0;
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
    }
    if (!down.moved) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - down.t) / 1000);
    const dLon = dx / size.r;
    const dLat = -dy / size.r;
    at.lon += dLon;
    at.lat += dLat;
    // The throw: the latest movement's speed, smoothed.
    speed.lon = speed.lon * 0.6 + (dLon / dt) * 0.4;
    speed.lat = speed.lat * 0.6 + (dLat / dt) * 0.4;
    down.x = e.clientX;
    down.y = e.clientY;
    down.t = now;
  });
  const release = () => {
    if (!down) return;
    // Still for a moment before letting go: no throw.
    if (performance.now() - down.t > 80) {
      speed.lon = 0;
      speed.lat = 0;
    }
    held = false;
    globe.classList.remove('dragging');
    setTimeout(() => (down = null));
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  // A click (not a drag) opens the piece over the globe; the globe stops
  // while it's open. Esc or a click outside the piece closes it.
  const dialog = document.querySelector<HTMLDialogElement>('[data-open]')!;
  const view = dialog.querySelector<HTMLElement>('[data-view]')!;
  const frameEl = dialog.querySelector<HTMLIFrameElement>('[data-frame]')!;
  const name = dialog.querySelector<HTMLElement>('[data-name]')!;
  const fit = () => view.style.setProperty('--k', String(view.clientWidth / 640));
  new ResizeObserver(fit).observe(view);
  function pick(t: Tile | null) {
    picked?.el.classList.remove('is-picked');
    picked = t;
    turn = null;
    if (!t) return;
    t.el.classList.add('is-picked');
    // The shortest way round to put this tile in the middle.
    const to = { lon: at.lon - wrap(t.lon + at.lon), lat: at.lat - wrap(t.lat + at.lat) };
    turn = { from: { ...at }, to, start: performance.now() };
    speed.lon = 0;
    speed.lat = 0;
    play(t);
  }
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dialog.open) pick(null);
  });
  globe.addEventListener('click', (e) => {
    e.preventDefault();
    if (down?.moved) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tile]');
    const t = el && tiles.find((x) => x.el === el);
    // A click off the tiles lets go; on a tile, the first click brings it to
    // the middle and the second opens it.
    if (!t) return pick(null);
    if (t !== picked || turn) return pick(t);
    const tile = t.el;
    const title = tile.querySelector('a')!.getAttribute('aria-label')!;
    frameEl.title = title;
    frameEl.src = `/_lab/motion/piece/${tile.dataset.id}`;
    name.textContent = title;
    held = true;
    dialog.showModal();
    fit();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    frameEl.removeAttribute('src');
    held = false;
  });

  requestAnimationFrame(frame);
}

/** Which piece goes in each slot, the same on every load. Slot by slot, it
    takes the piece whose nearest copy is farthest away (measured on the
    globe, bricks and wrap-around included), among the pieces used least so
    far. Then it swaps pairs of slots whenever that pushes copies of a piece
    farther apart (about 30ms, once). Copies of one piece end up nearly three
    tiles apart, so none sits beside or just past itself. */
function spread(pieces: number, cols: number, rows: number): number[] {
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
