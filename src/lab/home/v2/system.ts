// Round 6, F6 to F8 (2026-12-08): three ways to carry the system drawing
// (Hero.astro) through the page rather than leave it a picture on the side.
// Nahuel asked to see all three.
//
//   map      Each project owns a shape in the drawing (its glyph on the
//            card). Pointing at a card lifts its shape and runs a wire from
//            the shape down the grid's own rules to the card, a signal along it.
//   circuit  The grid's rules are wires: drawn as each row scrolls in, joined
//            to the drawing above and run out to the foot of the page, dots at
//            every corner, a signal on the long runs now and again.
//   field    A faint pattern of wires and dots behind the whole page; near the
//            pointer the dots wake and the hidden shapes show.
//
// Lab only. Everything here is decoration (aria-hidden); still with reduced
// motion.

const main = document.querySelector<HTMLElement>('main[data-variant]');
const variant = main?.dataset.variant;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg';

const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent?.append(node);
  return node;
};

/** A rect relative to `main`, which the overlay covers. */
const rel = (r: DOMRect) => {
  const m = main!.getBoundingClientRect();
  return { x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height, r: r.right - m.left, b: r.bottom - m.top };
};

if (main && variant === 'map') map(main);
if (main && variant === 'circuit') circuit(main);
if (main && variant === 'field') field(main);

function map(main: HTMLElement) {
  const sys = main.querySelector<SVGSVGElement>('.sys');
  const art = main.querySelector('[data-art]');
  const grid = main.querySelector<HTMLElement>('.g');
  if (!sys || !art || !grid) return;
  const shapes = [...art.querySelectorAll<SVGGElement>('.shape[data-p]')];
  let wire: SVGGElement | null = null;

  const clear = () => {
    shapes.forEach((s) => s.classList.remove('lit', 'dim'));
    if (wire) {
      const w = wire;
      w.classList.add('out');
      setTimeout(() => w.remove(), 300);
      wire = null;
    }
  };

  for (const card of main.querySelectorAll<HTMLElement>('.proj[data-p]')) {
    const enter = () => {
      clear();
      const p = card.dataset.p;
      shapes.forEach((s) => s.classList.add(s.dataset.p === p ? 'lit' : 'dim'));
      const shape = shapes.find((s) => s.dataset.p === p);
      const glyph = card.querySelector('.glyph');
      if (!shape || !glyph) return;
      // From the shape's centre down into the gap above the grid, across to
      // the card's left rule, down the rule to the glyph's line, in to it.
      const s = rel(shape.getBoundingClientRect());
      const g = rel(glyph.getBoundingClientRect());
      const c = rel(card.getBoundingClientRect());
      const top = rel(grid.getBoundingClientRect()).y;
      const sx = s.x + s.w / 2, sy = s.y + s.h / 2;
      const gy = g.y + g.h / 2, lx = c.x - 0.5;
      const d = `M${sx} ${sy}V${top - 20}H${lx}V${gy}H${g.x - 4}`;
      wire = el('g', { class: 'route' }, sys);
      el('path', { d, class: 'route-line', pathLength: 100 }, wire);
      if (!reduce) el('path', { d, class: 'route-pulse', pathLength: 100 }, wire);
      el('circle', { cx: sx, cy: sy, r: 4, class: 'route-end' }, wire);
      el('circle', { cx: g.x - 4, cy: gy, r: 3, class: 'route-end' }, wire);
    };
    card.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && enter());
    card.addEventListener('focus', enter);
    card.addEventListener('pointerleave', clear);
    card.addEventListener('blur', clear);
  }
}

function circuit(main: HTMLElement) {
  const sys = main.querySelector<SVGSVGElement>('.sys');
  const art = main.querySelector('[data-art]');
  const grid = main.querySelector<HTMLElement>('.g');
  if (!sys || !art || !grid) return;
  let io: IntersectionObserver | null = null;

  const build = () => {
    sys.replaceChildren();
    io?.disconnect();
    const cards = [...main.querySelectorAll<HTMLElement>('.proj')];
    const gr = rel(grid.getBoundingClientRect());
    type Cell = ReturnType<typeof rel> & { card: HTMLElement };
    const rows = new Map<number, Cell[]>();
    for (const card of cards) {
      const r = { ...rel(card.getBoundingClientRect()), card };
      const key = Math.round(r.y);
      rows.set(key, [...(rows.get(key) ?? []), r]);
    }

    // The drawing's lowest dots drop into the grid at its outer rules.
    const nodes = [...art.querySelectorAll('.node')].map((n) => rel(n.getBoundingClientRect())).sort((a, b) => b.y - a.y);
    const drops = el('g', { class: 'row on' }, sys);
    const left = nodes.filter((n) => n.x < gr.x + gr.w * 0.75).slice(0, 1);
    const right = nodes.filter((n) => n.x >= gr.x + gr.w * 0.75).slice(0, 1);
    for (const n of [...left, ...right]) {
      const nx = n.x + n.w / 2, ny = n.y + n.h / 2;
      const ex = n === left[0] ? gr.x + gr.w / 2 : gr.r;
      const d = `M${nx} ${ny}V${gr.y - 24}H${ex}V${gr.y}`;
      el('path', { d, class: 'wire', pathLength: 100 }, drops);
      if (!reduce) el('path', { d, class: 'pulse', pathLength: 100, style: `--i:${n === left[0] ? 0 : 1}` }, drops);
      el('circle', { cx: ex, cy: gr.y, r: 3.5, class: 'node' }, drops);
    }

    // Each row: its cells' outlines and the bars' top rules, a dot at every
    // corner. Drawn as the row scrolls in.
    let i = 0;
    for (const [, cells] of [...rows].sort((a, b) => a[0] - b[0])) {
      const g = el('g', { class: 'row', style: `--i:${i++}` }, sys);
      for (const c of cells) {
        el('path', { d: `M${c.x} ${c.y}H${c.r}V${c.b}H${c.x}Z`, class: 'wire', pathLength: 100 }, g);
        const bar = c.card.querySelector('.bar');
        if (bar) {
          const b = rel(bar.getBoundingClientRect());
          el('path', { d: `M${c.x} ${b.y}H${c.r}`, class: 'wire', pathLength: 100 }, g);
        }
        for (const [x, y] of [[c.x, c.y], [c.r, c.y], [c.x, c.b], [c.r, c.b]]) el('circle', { cx: x, cy: y, r: 3.5, class: 'node' }, g);
      }
      g.dataset.y = String(cells[0].y);
    }

    // Out of the grid's foot to the end of the page.
    const foot = el('g', { class: 'row' }, sys);
    const fx = gr.x + gr.w / 2;
    const end = main.getBoundingClientRect().height - 8;
    const fd = `M${fx} ${gr.b}V${end}`;
    el('path', { d: fd, class: 'wire', pathLength: 100 }, foot);
    if (!reduce) el('path', { d: fd, class: 'pulse', pathLength: 100, style: '--i:2' }, foot);
    el('circle', { cx: fx, cy: end, r: 5, class: 'node' }, foot);

    const groups = [...sys.querySelectorAll<SVGGElement>('.row:not(.on)')];
    if (reduce) {
      groups.forEach((g) => g.classList.add('on'));
      return;
    }
    // A row draws when its top comes a little way into view.
    const probes = groups.map((g, k) => {
      const probe = document.createElement('i');
      probe.className = 'sys-probe';
      probe.style.top = `${g.dataset.y ?? gr.b}px`;
      probe.dataset.k = String(k);
      main.append(probe);
      return probe;
    });
    io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) {
        groups[Number((e.target as HTMLElement).dataset.k)]?.classList.add('on');
        io?.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -12% 0px' });
    probes.forEach((p) => io!.observe(p));
  };

  // Lay it out once fonts and images have settled the cells' sizes.
  const ready = () => {
    main.querySelectorAll('.sys-probe').forEach((p) => p.remove());
    build();
  };
  if (document.readyState === 'complete') ready();
  else addEventListener('load', ready, { once: true });
  let t = 0;
  addEventListener('resize', () => {
    clearTimeout(t);
    t = window.setTimeout(ready, 150);
  });
}

function field(main: HTMLElement) {
  const canvas = main.querySelector<HTMLCanvasElement>('canvas.field');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const STEP = 56;
  // A fixed hash per grid point, so the pattern is the same every visit.
  const hash = (x: number, y: number) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const probe = document.createElement('i');
  main.append(probe);
  const colour = (v: string) => {
    probe.style.color = `var(${v})`;
    return getComputedStyle(probe).color;
  };
  const C = { line: colour('--line'), ink: colour('--ink'), red: colour('--art-red'), blue: colour('--art-blue'), yellow: colour('--yellow') };
  probe.remove();

  let w = 0, h = 0, px = -9999, py = -9999, raf = 0;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth;
    h = innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };
  const near = (x: number, y: number) => Math.max(0, 1 - Math.hypot(x - px, y - py) / 220);

  function draw() {
    raf = 0;
    ctx!.clearRect(0, 0, w, h);
    const cols = Math.ceil(w / STEP) + 1, rows = Math.ceil(h / STEP) + 1;
    ctx!.lineWidth = 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * STEP + 0.5, y = j * STEP + 0.5, r = hash(i, j), k = near(x, y);
      // Wires: some points run a rule right or down, one to three steps.
      if (r < 0.16 || (r > 0.3 && r < 0.4)) {
        const len = 1 + Math.floor(hash(j, i) * 3);
        const right = r < 0.16;
        const ex = right ? x + len * STEP : x, ey = right ? y : y + len * STEP;
        const kk = Math.max(k, near(ex, ey));
        ctx!.strokeStyle = kk > 0.02 ? C.ink : C.line;
        ctx!.globalAlpha = kk > 0.02 ? 0.25 + kk * 0.75 : 1;
        ctx!.beginPath();
        ctx!.moveTo(x, y);
        ctx!.lineTo(ex, ey);
        ctx!.stroke();
        ctx!.globalAlpha = 1;
      }
      // Hidden shapes: a few points carry a primary shape that shows only
      // near the pointer.
      if (r > 0.965 && k > 0) {
        const s = 14 + 10 * k;
        ctx!.globalAlpha = Math.min(1, k * 1.4) * 0.9;
        const t = Math.floor(hash(i + 7, j + 3) * 3);
        ctx!.fillStyle = t === 0 ? C.blue : t === 1 ? C.yellow : C.red;
        ctx!.beginPath();
        if (t === 0) ctx!.arc(x, y, s / 2, 0, Math.PI * 2);
        else if (t === 1) { ctx!.moveTo(x - s / 2, y + s / 2); ctx!.lineTo(x + s / 2, y - s / 2); ctx!.lineTo(x + s / 2, y + s / 2); ctx!.closePath(); }
        else ctx!.rect(x - s / 2, y - s / 2, s, s);
        ctx!.fill();
        ctx!.globalAlpha = 1;
      }
      // Dots: tiny at rest, waking to ink near the pointer.
      ctx!.fillStyle = k > 0.02 ? C.ink : C.line;
      ctx!.beginPath();
      ctx!.arc(x, y, 1.4 + k * 2.6, 0, Math.PI * 2);
      ctx!.fill();
    }
  }

  resize();
  addEventListener('resize', resize);
  if (!reduce && matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', (e) => {
      px = e.clientX;
      py = e.clientY;
      if (!raf) raf = requestAnimationFrame(draw);
    });
    document.addEventListener('pointerleave', () => {
      px = py = -9999;
      if (!raf) raf = requestAnimationFrame(draw);
    });
  }
}
