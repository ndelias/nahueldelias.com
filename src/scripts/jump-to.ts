// A case study's "Jump to" list (chosen in the design lab, round 7): on a
// wide screen the page's first three columns hold a list of its sections
// that stays in view as you read, the one you're in set in ink. The pages
// leave those columns free from the first paint (PartPage.astro and
// pages/work/[slug].astro), and the blocks' labels and intros move above
// them in src/styles/deferred.css, under "Jump to".
//
// Built here, after the first paint, from the labels already on the page,
// so the list costs the page's HTML nothing. Sections get ids from their
// labels; a link to one (#mobile-design) lands once they exist. On a phone
// there's no list: the layout there is unchanged.
import { box, onLayout, reduce } from './measure';

// Whether the reader has scrolled by hand or typed since the page loaded,
// as DeferredStyles.astro tracks it.
let moved = false;
for (const e of ['wheel', 'touchstart', 'keydown'])
  addEventListener(e, () => (moved = true), { once: true, passive: true });

const main = document.querySelector<HTMLElement>('main.case:not(.study)');
if (main) build(main);

/** The sections, top to bottom: the decision, each body section and each
 *  labelled block (a part's tabs, how it works, the flow…). A block inside
 *  a part's tabs is a step in. */
function sections(main: HTMLElement) {
  const labels = [
    ...main.querySelectorAll<HTMLElement>(':is(.decision, .body) :is(.body-section > .margin, h2.label, .label.mono)'),
  ].filter((e, _, all) => !all.some((o) => o !== e && o.contains(e)));
  return labels.map((label) => ({
    label,
    block: label.closest<HTMLElement>('.decision, .tab-head, section, figure') ?? label,
    text: (label.querySelector('.label') ?? label).textContent!.trim(),
    inner: !!label.closest('.tab-panel'),
  }));
}

function slug(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'section'
  );
}

function build(main: HTMLElement) {
  const body = main.querySelector<HTMLElement>(':scope > .body');
  const first = main.querySelector<HTMLElement>(':scope > .decision') ?? body;
  let found = sections(main);
  if (!body || !first || found.length < 2) return;

  const nav = document.createElement('nav');
  nav.className = 'jump-nav';
  nav.setAttribute('aria-label', 'Jump to');
  // Hidden until deferred.css shows it, from 1024px wide: on a phone, and
  // before those styles have arrived, it stays out of the way.
  nav.hidden = true;
  nav.innerHTML = '<div class="jump-in"><p class="jump-head mono muted">Jump to</p><ol></ol></div>';
  const list = nav.querySelector('ol')!;

  // Ids from the labels, kept by position: a block's own script can
  // redraw it after this has run (the steps, the gallery), so the sections
  // are looked up again when one has gone and their ids put back.
  const ids = found.map((s) => {
    let id = s.block.id || slug(s.text);
    if (!s.block.id) for (let n = 2; document.getElementById(id); n++) id = `${slug(s.text)}-${n}`;
    return id;
  });
  const fresh = () => {
    if (found.every((s) => s.label.isConnected)) return;
    const again = sections(main);
    if (again.length === found.length) found = again;
  };
  let links: HTMLAnchorElement[] | undefined;
  // Each link follows its section's id: ours, or one a redrawn block brought
  // with it, so a copied link still lands.
  const named = () =>
    found.forEach((s, i) => {
      s.block.id ||= ids[i];
      if (links?.[i] && links[i].hash !== `#${s.block.id}`) links[i].href = `#${s.block.id}`;
    });
  named();

  links = found.map((s, i) => {
    const id = ids[i];
    const li = document.createElement('li');
    if (s.inner) li.className = 'inner';
    const a = document.createElement('a');
    a.href = `#${id}`;
    a.textContent = s.text;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      fresh();
      named();
      land(found[i].block);
      history.replaceState(null, '', a.hash);
    });
    li.append(a);
    list.append(li);
    return a;
  });
  first.before(nav);

  // Beside the decision and the body, from the top of the one to the end
  // of the other, so it stops before what follows (the parts, the pager).
  // In page coordinates: main isn't positioned.
  const place = () => {
    // Below 1024px it's a row pinned to the top of the screen (deferred.css).
    if (innerWidth < 1024) {
      nav.removeAttribute('style');
      return;
    }
    const m = box(main),
      f = box(first),
      b = box(body);
    const left = m.left + parseFloat(getComputedStyle(main).paddingLeft);
    nav.style.left = `${left}px`;
    nav.style.width = `${Math.max(0, b.left - left)}px`;
    nav.style.top = `${f.top}px`;
    nav.style.height = `${b.bottom - f.top}px`;
  };

  // The one you're in: the last whose label has passed a third of the way
  // down the screen (the first until then), and the last at the bottom.
  const current = () => {
    fresh();
    const line = innerHeight * 0.33;
    let at = 0;
    found.forEach((s, i) => {
      if (s.label.getBoundingClientRect().top <= line) at = i;
    });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) at = found.length - 1;
    links.forEach((a, i) =>
      i === at ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'),
    );
    if (innerWidth >= 1024) return;
    // The row: shown while you're among the sections, from the first one
    // reaching the top until the last one has gone by.
    nav.classList.toggle('shown', first.getBoundingClientRect().top < 44 && body.getBoundingClientRect().bottom > 88);
    // The one you're in at the row's start, when it changes.
    if (at !== was) {
      was = at;
      const li = links[at].parentElement!;
      list.scrollTo({
        left: li.offsetLeft - parseFloat(getComputedStyle(list).paddingLeft),
        behavior: reduce ? 'auto' : 'smooth',
      });
    }
  };
  let was = -1;
  // Once a frame at most: it measures every label.
  let queued = 0;
  addEventListener(
    'scroll',
    () => {
      if (!queued) queued = requestAnimationFrame(() => ((queued = 0), current()));
    },
    { passive: true },
  );
  // Blocks below take their real heights as they render, moving the labels
  // without a scroll: place the list and pick the current one again.
  onLayout(() => {
    fresh();
    named();
    place();
    current();
  });
  place();
  current();

  // A link to one of these sections (#mobile-design): its id didn't exist
  // when the page loaded, so land on it now, unless the reader has moved.
  // (DeferredStyles lands it again if its styles arrive after this.)
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target && !moved && found.some((s) => s.block === target)) land(target);
}

/** A section to the top, under the frame's header (scroll-margin-top in
 *  deferred.css). Blocks above it are skipped until seen
 *  (content-visibility), and their real heights only arrive as they
 *  render: land, then land again once they have. */
function land(el: HTMLElement) {
  const go = () => el.scrollIntoView({ block: 'start' });
  go();
  requestAnimationFrame(() => setTimeout(go, 60));
}
