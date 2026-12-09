// The homepage cards' behaviours (src/scripts/works.ts): their frames come
// in after the first paint, and a card plays its project's reel in place
// while pointed at or focused. Under reduced motion there are no reels.

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Frames held back until after the first paint (Works.astro): when one
 *  arrives (or fails) its .shot loses .loading and it fades in. `slow`
 *  holds each frame back that many ms, to watch it load on a fast
 *  connection. */
export function later({ slow = 0 } = {}) {
  for (const img of document.querySelectorAll<HTMLImageElement>('img[data-later-src]')) {
    const shot = img.closest<HTMLElement>('.loading');
    const done = () => {
      img.removeEventListener('load', done);
      img.removeEventListener('error', done);
      if (!shot) return;
      shot.classList.remove('loading');
    };
    img.addEventListener('load', done);
    img.addEventListener('error', done);
    const load = () => {
      img.srcset = img.dataset.laterSrcset ?? '';
      img.src = img.dataset.laterSrc!;
      img.removeAttribute('data-later-src');
      if (img.complete) done();
    };
    if (slow) setTimeout(load, slow);
    else load();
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
