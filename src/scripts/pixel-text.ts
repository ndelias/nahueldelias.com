// The pointer for the pixel effect (src/components/PixelDefs.astro): over
// anything with data-pxt, the circle follows it. Armed on the pointer's
// first visit and from then on. With data-pxt-cycle the colour moves on to
// the next Bauhaus primary each visit. A fine pointer only, and none of it
// under reduced motion.
const TONES = ['var(--art-red)', 'var(--yellow)', 'var(--art-blue)'];

export function pixelText() {
  if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of document.querySelectorAll<HTMLElement>('[data-pxt]')) {
    let k = -1;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--x', `${e.clientX - r.left}px`);
      el.style.setProperty('--y', `${e.clientY - r.top}px`);
    });
    el.addEventListener('pointerenter', () => {
      if (el.hasAttribute('data-pxt-cycle')) el.style.setProperty('--tone', TONES[(k = (k + 1) % TONES.length)]);
      el.classList.add('hot', 'armed');
    });
    el.addEventListener('pointerleave', () => el.classList.remove('hot'));
  }
}
