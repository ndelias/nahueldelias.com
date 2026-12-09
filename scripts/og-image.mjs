#!/usr/bin/env node
// The link preview image (og:image): the About page's photo in its red
// duotone, in a tilted frame on a red block, with the name and role under
// it. Run after the photo or the name changes; the PNG is committed.
//
//   node scripts/og-image.mjs   (out: public/og.png)
//
// 1200×630 is the shape every wide preview uses. Slack and others show a
// small square cut from the middle instead, so everything sits in the
// centre 630×630: there the photo, name and role still read at ~180px.
// Drawn at 1x: the photo is 431px across, and at 2x it would be blown up
// soft. Drawn in Chrome with the site's own fonts and the About page's
// duotone filter (src/components/home/About.astro), so it matches the page.

import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { launch } from './lib/browser.mjs';

const OUT = 'public/og.png';
const W = 1200;
const H = 630;

const data = async (type, file) => `data:${type};base64,${(await readFile(file)).toString('base64')}`;
const font = (file) => data('font/woff2', `src/assets/fonts/${file}`);

const html = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  @font-face { font-family: "Instrument Sans"; font-weight: 500; src: url(${await font('instrument-sans-latin-500-normal.woff2')}); }
  @font-face { font-family: "Instrument Sans"; font-weight: 400; src: url(${await font('instrument-sans-latin-400-normal.woff2')}); }
  html, body { margin: 0; width: ${W}px; height: ${H}px; background: #E8E6E0; color: #1B1A18; overflow: hidden; font-family: "Instrument Sans", sans-serif; }
  /* The centre square. */
  .stack { position: absolute; left: ${(W - H) / 2}px; width: ${H}px; top: 0; height: ${H}px; }
  .pic { position: absolute; left: 150px; top: 44px; width: 330px; height: 370px; }
  .block { position: absolute; inset: 20px -16px -14px 24px; background: #d4452c; transform: rotate(3deg); }
  .frame { position: absolute; inset: 0; background: #F2F1ED; padding: 9px; border: 1.5px solid #1B1A18; transform: rotate(-3deg); }
  .crop { width: 100%; height: 100%; overflow: hidden; }
  /* Closer in than the page, so the face carries in a small thumbnail. */
  img { display: block; width: 100%; height: 100%; object-fit: cover; filter: url(#duo-red); transform: scale(1.5); transform-origin: 52% 48%; }
  p { position: absolute; left: 0; right: 0; margin: 0; text-align: center; line-height: 1; }
  .name { top: 452px; font-size: 64px; font-weight: 500; letter-spacing: -0.04em; }
  .role { top: 530px; font-size: 34px; font-weight: 400; letter-spacing: -0.01em; color: #67645E; }
</style></head><body>
  <svg width="0" height="0" style="position:absolute"><filter id="duo-red" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0" /><feComponentTransfer><feFuncR type="table" tableValues="0.831 0.949" /><feFuncG type="table" tableValues="0.271 0.945" /><feFuncB type="table" tableValues="0.173 0.929" /></feComponentTransfer></filter></svg>
  <div class="stack">
    <div class="pic"><div class="block"></div><div class="frame"><div class="crop"><img src="${await data('image/webp', 'src/assets/about/photo.webp')}" alt=""></div></div></div>
    <p class="name">Nahuel D'Elias</p>
    <p class="role">Product engineer</p>
  </div>
</body></html>`;

const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((img) => img.decode()));
});
const shot = await page.screenshot({ type: 'png' });
await browser.close();

// Palette PNG: the image is greys and one red, from paper to red, so 128
// colours lose nothing visible and keep the file small (some previews,
// WhatsApp's among them, skip images over ~300KB).
await writeFile(OUT, await sharp(shot).png({ palette: true, colours: 128, compressionLevel: 9 }).toBuffer());
console.log(`${OUT}: ${W}×${H}`);
