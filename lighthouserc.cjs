// Lighthouse CI (§6). Every audited page must score ≥ 95 in performance,
// accessibility, best practices and SEO, with LCP < 1.5s, CLS < 0.05 and no
// contrast failures, on simulated mobile 4G.
//
// The pages: every page in dist/ a search engine may index, found in the
// built HTML, so a new page is audited the day it ships. Left out are the
// pages that say <meta name="robots" content="noindex">: redirects, /_tokens,
// a part's "What changed" page, and the motion pieces' bare frames (shown
// inside /motion, which is audited).
//
// Each page loads 5 times and the median counts: on animated pages one slow
// load moved performance between 0.94 and 0.95 with 3. CI splits the pages
// across parallel jobs with LHCI_SHARD ("2/3": the second of three); every
// third page in path order. Without it, every page.
const { existsSync, readdirSync, readFileSync } = require('node:fs');
const { join, relative, sep } = require('node:path');

const DIST = join(__dirname, 'dist');

function pages(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return pages(path);
    if (e.name !== 'index.html') return [];
    if (/<meta name="robots" content="noindex"/.test(readFileSync(path, 'utf8'))) return [];
    const rel = relative(DIST, dir).split(sep).join('/');
    return [rel ? `/${rel}/` : '/'];
  });
}

const all = pages(DIST).sort();
const shard = process.env.LHCI_SHARD?.match(/^(\d+)\/(\d+)$/);
const urls = shard ? all.filter((_, i) => i % Number(shard[2]) === Number(shard[1]) - 1) : all;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

const median = (minScore) => ['error', { minScore, aggregationMethod: 'median' }];
const BUDGET = {
  'categories:performance': median(0.95),
  'categories:accessibility': median(0.95),
  'categories:best-practices': median(0.95),
  'categories:seo': median(0.95),
  'largest-contentful-paint': ['error', { maxNumericValue: 1499, aggregationMethod: 'median' }],
  'cumulative-layout-shift': ['error', { maxNumericValue: 0.049, aggregationMethod: 'median' }],
  'color-contrast': median(1),
};

module.exports = {
  ci: {
    collect: {
      staticDistDir: './dist',
      url: urls,
      numberOfRuns: 5,
      settings: { formFactor: 'mobile', throttlingMethod: 'simulate' },
    },
    assert: {
      assertMatrix: urls.map((url) => ({
        matchingUrlPattern: `^https?://[^/]+${escape(url)}$`,
        assertions: BUDGET,
      })),
    },
    upload: { target: 'filesystem', outputDir: './.lighthouseci/reports' },
  },
};
