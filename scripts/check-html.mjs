#!/usr/bin/env node
// HTML size report: every built page's HTML, and whether it reaches a
// visitor in one round trip. A report, not a gate (since 2026-12-07): a
// second round trip is allowed, and lighthouserc.cjs holds the line that
// matters (LCP under 1.5s on mobile 4G).
//
// Why it's still worth seeing: TCP's first round trip carries about 14.4KB
// of a page (initial window: 10 packets of ~1460 bytes, less headers). Past
// that the page needs a second trip, ~150ms more LCP on Lighthouse's mobile
// 4G (measured 2026-12-07: Licensing 1052ms at 14.4KB, 1203ms just over).
// Vercel sends Brotli at quality 3 (matched byte for byte against the live
// site; it can't be changed and it ignores precompressed files), which for
// these pages comes out ~5% larger than gzip. So this reports both: gzip
// (what Lighthouse CI's local server sends) and Brotli q3 (what visitors
// get), and marks pages past one trip. Dependency-free.

import { readFile, readdir, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const ONE_TRIP = 14_400; // bytes on the wire: TCP's first round trip, less headers
const DIST = resolve(process.argv[2] ?? 'dist');
const kb = (n) => `${(n / 1000).toFixed(1)} KB`;

if (!existsSync(DIST)) {
  console.error(`No build at ${DIST}. Run \`npm run build\` first.`);
  process.exit(1);
}

async function pages(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await pages(p)));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const sizes = [];
for (const file of await pages(DIST)) {
  const path = '/' + relative(DIST, file).split(sep).join('/').replace(/index\.html$/, '');
  const html = await readFile(file);
  const br = brotliCompressSync(html, { params: { [constants.BROTLI_PARAM_QUALITY]: 3 } }).length;
  sizes.push({ path, gzip: gzipSync(html).length, br });
}
sizes.sort((a, b) => b.br - a.br);

const two = sizes.filter((s) => s.br > ONE_TRIP);
const lines = ['            gzip  Vercel br', ...sizes.map((s) => `${s.br > ONE_TRIP ? '2 trips' : '1 trip '}  ${kb(s.gzip).padStart(8)}  ${kb(s.br).padStart(8)}  ${s.path}`)];
lines.push(`${sizes.length} pages; ${two.length} past one round trip (${kb(ONE_TRIP)} as Vercel sends it). LCP is gated in lighthouserc.cjs.`);
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `### HTML size\n\n\`\`\`\n${lines.join('\n')}\n\`\`\`\n`);
