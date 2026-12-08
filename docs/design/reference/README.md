# Design references

## Case study mocks: dc.html

`dc.html` renders a canvas mock (`docs/design/*.dc.html`) in any browser with no runtime: `dc.html?mock=CaseStudy` (the hub) or `dc.html?mock=SubStudy` (a part page), plus `&theme=dark`. It implements just enough of the canvas format for these mocks (`{{expr}}`, `<sc-for>`, `<helmet>`, the Component class) and uses the local fonts below instead of Google Fonts. Serve `docs/design/` over HTTP; `[data-ready]` on `<html>` means it has rendered.

## Homepage reference

Standalone version of `docs/design/Main.dc.html` that opens in any browser with no runtime (the `.dc.html` mocks need the Design canvas's `support.js`, which isn't a public file).

- `home.html`: same tokens, sizes, easing, timings and behavior as the canvas mock, including the looping strip, the (Index) view and arrow keys.
- `fonts/`: Instrument Sans 400/500 and DM Mono 400, Latin subset, from @fontsource (OFL).
- `screens/`: screenshots of this mock at 1440×900, captured from `home.html` with `?still=1`.

URL options: `?theme=dark`, `?view=index`, `?active=0..7`, `?still=1` (freezes the video sheen and progress bar so screenshots are stable).

This is a design reference at a fixed 1440px frame. Port the values and behavior, not the markup. There's no phone layout yet.

## No longer compared

Until 2026-12-08, CI re-captured `screens/` from `home.html` and posted a report comparing the built pages with these mocks on every PR. The site had moved on from the mocks on purpose, so the report was retired (it's in git history). The site's own gate is its baselines in `tests/screens/` (`scripts/screens.mjs check`, refreshed with `npm run screens:update`).
