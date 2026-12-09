// Measuring the page for drawings laid over it (the case studies' Jump to
// list, src/scripts/jump-to.ts): where an element sits in page
// coordinates, and a redraw whenever the layout changes. Left from the old
// homepage's lines, cleared out on 2026-12-08.

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A rect in page coordinates. */
export const box = (e: Element) => {
  const r = e.getBoundingClientRect();
  return { left: r.left + scrollX, right: r.right + scrollX, top: r.top + scrollY, bottom: r.bottom + scrollY, width: r.width, height: r.height };
};

/** Redraw on layout changes: resizes, fonts, images arriving. */
export function onLayout(draw: () => void) {
  let raf = 0;
  const again = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  };
  new ResizeObserver(again).observe(document.body);
  document.fonts.ready.then(again);
  addEventListener('load', again);
  again();
}
