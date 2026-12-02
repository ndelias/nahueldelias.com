// The homepage cards' loading boxes are drawn from src/assets/work-grids.json
// (scripts/card-grids.mjs). Every still needs its grid, and a grid made from
// an older still is stale: re-run `node scripts/card-grids.mjs`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLS, ROWS, digest, stills } from '../scripts/card-grids.mjs';

const grids = JSON.parse(readFileSync(new URL('../src/assets/work-grids.json', import.meta.url), 'utf8'));
const run = 'run `node scripts/card-grids.mjs`';

test('every still has a grid of the right size, made from the still as it is now', async () => {
  const all = await stills();
  assert.ok(all.length > 0, 'no stills found');
  for (const [id, path] of all) {
    const g = grids[id];
    assert.ok(g, `${id} has no grid: ${run}`);
    assert.equal(g.of, await digest(path), `${id}'s grid is stale: ${run}`);
    assert.deepEqual([g.cols, g.rows, g.grid.length], [COLS, ROWS, ROWS]);
    assert.ok(g.grid.every((r) => r.length === COLS), `${id} has a short row`);
  }
  const extra = Object.keys(grids).filter((id) => !all.some(([i]) => i === id));
  assert.deepEqual(extra, [], `grids for stills that are gone: ${run}`);
});
