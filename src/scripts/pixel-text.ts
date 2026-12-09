// The pixel effect for words and marks: About's name, "Get in touch", the
// ND on Works, and the footer's "Let's build something". Two copies over
// the thing itself, one in big pale pixels and one in small pixels of
// --tone, shown in a circle at the pointer while the thing gives way
// there.
//
// Markup: an element with data-pxt holding the real thing as .txt, and two
// aria-hidden copies, .ghost.a and .ghost.b. With data-pxt-clone the
// copies are made here, when the pointer first comes, so they cost the
// page's HTML nothing (the footer, on every page). With data-pxt-cycle the
// colour moves on to the next Bauhaus primary on each visit.
//
// Until the pointer first comes (.armed), the thing is plain and the
// copies hidden. A mask, even one that shows nothing, doesn't keep text out
// of the largest paint; on /about a filtered copy counted as the name and
// painted up to half a second late.
//
// The filters and styles below are one source: PixelDefs.astro puts them
// in the page where copies are in the HTML (they must be hidden from the
// first paint); elsewhere pixelText() adds them. None of it under reduced
// motion.
//
// On a touch screen, the words and marks (those with a .txt) follow a
// finger held on them and dragged, as a cursor does: there they don't
// scroll the page or open the long-press menu (.touch). The photo frames
// stay a cursor's only, so a thumb can still scroll past them.

// Its circle's size is --px-r, registered as a length so it can ease; a
// plain --r was taken (the system diagrams' grid row), and registering it
// broke their layout on every page with the footer.

/** A dot sampled per cell, grown to fill it: 16px cells, then 8px. */
export const PIXEL_DEFS =
  '<svg class="px-defs" aria-hidden="true" focusable="false">' +
  '<filter id="px-a" x="0" y="0" width="100%" height="100%"><feFlood x="7" y="7" width="2" height="2"/><feComposite width="16" height="16"/><feTile result="t"/><feComposite in="SourceGraphic" in2="t" operator="in"/><feMorphology operator="dilate" radius="7"/></filter>' +
  '<filter id="px-b" x="0" y="0" width="100%" height="100%"><feFlood x="3" y="3" width="2" height="2"/><feComposite width="8" height="8"/><feTile result="t"/><feComposite in="SourceGraphic" in2="t" operator="in"/><feMorphology operator="dilate" radius="3"/></filter>' +
  '</svg>';

const MASK = (stops: string) => `radial-gradient(circle var(--px-r) at var(--x,50%) var(--y,50%),${stops})`;
export const PIXEL_CSS = [
  "@property --px-r{syntax:'<length>';inherits:true;initial-value:0px}",
  '.px-defs{position:absolute;width:0;height:0}',
  '[data-pxt]{--px-r:0px;position:relative}',
  '[data-pxt].hot{--px-r:200px}',
  '[data-pxt].touch{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}',
  '[data-pxt].touch.hot{--px-r:140px}',
  '[data-pxt] :is(.txt,.ghost){transition:--px-r 200ms var(--ease)}',
  `[data-pxt].armed .txt{-webkit-mask:${MASK('transparent 45%,#000 85%')};mask:${MASK('transparent 45%,#000 85%')}}`,
  '[data-pxt]:not(.armed) .ghost{visibility:hidden}',
  `[data-pxt] .ghost{position:absolute;inset:0;pointer-events:none;user-select:none;-webkit-mask:${MASK('#000 55%,transparent 100%')};mask:${MASK('#000 55%,transparent 100%')}}`,
  '[data-pxt] .ghost.a{color:color-mix(in srgb,var(--tone,var(--art-red)) 35%,var(--bg));filter:url(#px-a)}',
  '[data-pxt] .ghost.b{color:var(--tone,var(--art-red));filter:url(#px-b)}',
  '@media (prefers-reduced-motion:reduce){[data-pxt] :is(.txt,.ghost){transition:none}}',
].join('');

const TONES = ['var(--art-red)', 'var(--yellow)', 'var(--art-blue)'];

export function pixelText() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fine = matchMedia('(pointer: fine)').matches;
  const els = [...document.querySelectorAll<HTMLElement>('[data-pxt]')].filter((el) => fine || el.querySelector('.txt'));
  if (!els.length) return;
  if (!document.getElementById('px-a')) {
    document.body.insertAdjacentHTML('beforeend', PIXEL_DEFS);
    const style = document.createElement('style');
    style.textContent = PIXEL_CSS;
    document.head.append(style);
  }
  for (const el of els) {
    let k = -1;
    if (!fine) el.classList.add('touch');
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--x', `${e.clientX - r.left}px`);
      el.style.setProperty('--y', `${e.clientY - r.top}px`);
    };
    el.addEventListener('pointermove', at);
    // A finger arrives where it lands, not where the last one left.
    el.addEventListener('pointerenter', (e) => {
      at(e);
      const txt = el.querySelector('.txt');
      if (txt && el.hasAttribute('data-pxt-clone') && !el.querySelector('.ghost')) {
        for (const c of ['a', 'b']) {
          const ghost = txt.cloneNode(true) as HTMLElement;
          ghost.className = `ghost ${c}`;
          ghost.setAttribute('aria-hidden', 'true');
          el.append(ghost);
        }
      }
      if (el.hasAttribute('data-pxt-cycle')) el.style.setProperty('--tone', TONES[(k = (k + 1) % TONES.length)]);
      el.classList.add('hot', 'armed');
    });
    for (const t of ['pointerleave', 'pointercancel']) el.addEventListener(t, () => el.classList.remove('hot'));
  }
}
