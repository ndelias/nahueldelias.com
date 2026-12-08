// M19, dot number. Each figure is drawn in dots, some square and some round.
// Changing figure, the old dots scatter outward and fade, quickly; the new
// ones are drawn where they'd scatter to and settle home, each a little
// later than the last (its delay is part of the font's seeded layout), so
// the figure assembles rather than appears. While on screen it moves to the
// next figure every few seconds; picking one restarts the wait. Reduced
// motion: figures swap in place and nothing advances on its own.

import { define } from '../runtime';
import { CELL, dotsSvg, layout } from './font';

const HOLD_MS = 3200;
const LEAVE_MS = 320;

define('dot-number', (stage, { reduce }) => {
  const root = stage.querySelector<HTMLElement>('[data-dotnum]')!;
  const svg = root.querySelector<SVGSVGElement>('[data-svg]')!;
  const value = root.querySelector<HTMLElement>('[data-value]')!;
  const label = root.querySelector<HTMLElement>('[data-label]')!;
  const picks = [...root.querySelectorAll<HTMLButtonElement>('[data-pick]')];
  const stats: { value: string; label: string }[] = JSON.parse(root.dataset.stats!);
  let at = 0;
  let timer = 0;
  let playing = false;
  let swap = 0;

  const scatter = (el: Element, dx: number, dy: number) => {
    (el as SVGElement).style.transform = `translate(${dx * CELL}px, ${dy * CELL}px)`;
    (el as SVGElement).style.opacity = '0';
  };

  const show = (i: number) => {
    const prev = stats[at].value;
    at = i;
    const s = stats[i];
    picks.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    value.textContent = s.value;
    label.textContent = s.label;
    clearTimeout(swap);
    if (reduce) {
      svg.innerHTML = dotsSvg(s.value);
      return;
    }
    // Out: every dot flies off along its own scatter.
    svg.classList.add('out');
    const old = layout(prev).dots;
    [...svg.children].forEach((el, k) => {
      const d = old[k % old.length];
      (el as SVGElement).style.transitionDelay = `${(d.delay / 380) * 120}ms`;
      scatter(el, -d.dx * 0.6, -d.dy * 0.6);
    });
    // In: drawn scattered, then sent home on the next frames.
    swap = window.setTimeout(() => {
      svg.classList.remove('out');
      svg.innerHTML = dotsSvg(s.value);
      const dots = layout(s.value).dots;
      [...svg.children].forEach((el, k) => scatter(el, dots[k].dx, dots[k].dy));
      svg.getBoundingClientRect();
      requestAnimationFrame(() =>
        [...svg.children].forEach((el, k) => {
          const e = el as SVGElement;
          e.style.transitionDelay = `${dots[k].delay}ms`;
          e.style.transform = '';
          e.style.opacity = '';
        }),
      );
    }, LEAVE_MS);
  };

  const schedule = () => {
    clearTimeout(timer);
    if (playing && !reduce) timer = window.setTimeout(() => (show((at + 1) % stats.length), schedule()), HOLD_MS);
  };
  picks.forEach((b, i) =>
    b.addEventListener('click', () => {
      if (i !== at) show(i);
      schedule();
    }),
  );

  return {
    play() {
      if (playing) return;
      playing = true;
      schedule();
    },
    pause() {
      playing = false;
      clearTimeout(timer);
    },
  };
});
