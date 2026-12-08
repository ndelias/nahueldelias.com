// The motion globe: tiles on a sphere seen from the front. Each tile sits
// at a longitude and latitude on a grid that wraps all the way around, so
// the globe can turn forever. A tile's size and opacity follow how much it
// faces the viewer: big in the middle, shrinking to nothing at the rim.
//
// It turns on its own (drift). Dragging spins it, and on release it keeps
// the throw's speed, easing back to the drift. Only tiles near the front
// load and play their loop; the rest show a still. With reduced motion
// there's no drift and no loops, and dragging still works.

const COLS = 12; // around the equator; about half face the viewer
const ROWS = 14; // pole to pole and back, so latitude wraps too
const DRIFT = { lon: 0.1, lat: 0.025 }; // radians per second
const EASE_BACK = 0.9; // seconds for a throw to settle into the drift
const PLAY_AT = 0.55; // facing more than this: load and play the loop
const PAUSE_AT = 0.4;

const root = document.querySelector<HTMLElement>('[data-globe]');
if (root) start(root);

function start(globe: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const list = globe.querySelector('ul')!;
  const originals = [...list.querySelectorAll<HTMLElement>('[data-tile]')];

  // Fill every slot on the grid. The first copy of each piece stays in the
  // tab order; repeats are only there to be looked at.
  const tiles: { el: HTMLElement; video: HTMLVideoElement; lon: number; lat: number; playing: boolean }[] = [];
  const order = spread(originals.length, COLS * ROWS);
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
    // The globe's radius: most of the height, leaving room for the header.
    const r = Math.min(b.width * 0.46, b.height * 0.47);
    size = { w: b.width, h: b.height, r };
    // A tile at the center spans a bit less than its share of the equator.
    globe.style.setProperty('--tile-w', `${Math.round(r * ((Math.PI * 2) / COLS) * 0.86)}px`);
  };
  measure();
  new ResizeObserver(measure).observe(globe);

  // Where the globe has turned to, and how fast it's turning.
  const at = { lon: 0, lat: -0.2 };
  const drift = reduce ? { lon: 0, lat: 0 } : DRIFT;
  const speed = { ...drift };
  let held = false;

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!held) {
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
      if (face <= 0.02) {
        t.el.style.visibility = 'hidden';
        pause(t);
        continue;
      }
      const x = size.w / 2 + size.r * Math.sin(lon) * cp - tileW / 2;
      const y = size.h / 2 - size.r * Math.sin(lat) - tileH / 2;
      const scale = Math.pow(face, 1.15);
      t.el.style.visibility = 'visible';
      t.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      t.el.style.opacity = String(Math.min(1, face * 2.2).toFixed(3));
      t.el.style.zIndex = String(Math.round(face * 100));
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
  globe.addEventListener('click', (e) => {
    if (down?.moved) e.preventDefault();
  });

  requestAnimationFrame(frame);
}

/** Which piece goes in each slot: every piece in turn, shuffled within each
    round so neighbors differ, the same on every load. */
function spread(pieces: number, slots: number): number[] {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const out: number[] = [];
  while (out.length < slots) {
    const round = [...Array(pieces).keys()];
    for (let i = round.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [round[i], round[j]] = [round[j], round[i]];
    }
    if (out.length && round[0] === out.at(-1)) round.push(round.shift()!);
    out.push(...round);
  }
  return out.slice(0, slots);
}
