// How strong is this device, and how much can it draw? Four levels decide what is made at the start (memory); while the map is on screen
// a governor watches the frames and moves the sharpness and the number of trees up and down (speed). See VIEWER.md, "Weak computers and phones".
(function (root) {
  'use strict';
  // dpr: most points of the screen per point of the page; aa: smooth edges; rich: trees, grass and how far houses keep their details; trees: most trees drawn at once; reach: part of the distance at which houses get their details; keep, round: squares of
  // trees in memory, trees made of leaves; pic: side of one tree picture; fine, px: finest pieces of ground, and how large a cell must look to earn one; split: how much larger before it is cut finer again;
  // river: points per cell in the picture of the rivers; near, plain: squares of details and of houses in memory; nap: rest between two frames, ms
  const LEVELS = [
    { id: 'lowest', dpr: 1, aa: false, rich: .4, trees: 6000, reach: .35, keep: 90, round: 0, pic: 64, fine: 20, px: 12, split: 1.2, river: 2, squares: 36, whole: 12, plain: 40, nap: 34, late: true },
    { id: 'low', dpr: 1.25, aa: false, rich: .55, trees: 14000, reach: .5, keep: 150, round: 8, pic: 64, fine: 32, px: 10, split: 1, river: 2, squares: 60, whole: 20, plain: 80, nap: 24, late: true },
    { id: 'medium', dpr: 1.5, aa: true, rich: .8, trees: 32000, reach: .85, keep: 260, round: 20, pic: 128, fine: 48, px: 8.5, split: 1.2, river: 3, squares: 100, whole: 36, plain: 140, nap: 20, late: false },
    { id: 'high', dpr: 2, aa: true, rich: 1, trees: 64000, reach: 1, keep: 420, round: 36, pic: 128, fine: 72, px: 7, split: 1, river: 4, squares: 160, whole: 60, plain: 220, nap: 20, late: false }];
  /** guess({ card, touch, cores, memory, pixels }): the level to start with. card: name of the graphics card, memory: GB, both may be missing */
  function guess({ card = '', touch = false, cores = 0, memory = 0, pixels = 0 } = {}) {
    const c = card.toLowerCase(); if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(c)) return 0;
    if (touch) { if (memory && memory <= 2 || cores && cores <= 4 && !/apple/.test(c)) return 0; return 1; }   // a phone browser closes the page when it takes too much memory: always careful
    let l = 3; if (/intel|uhd|iris|mali|adreno|videocore|powervr|vega \d\b|radeon\(tm\) graphics|radeon graphics|geforce (mx|gt |[2-7]\d0m)/.test(c) && !/arc/.test(c)) l = 2;
    if (/hd graphics( [2-5]\d{3})?\b/.test(c) && !/uhd/.test(c)) l = 1; if (memory && memory <= 4 || cores && cores <= 2) l = Math.min(l, 1); if (l === 2 && pixels > 5e6) l = 1; return l;
  }
  // the ladder of the governor: [part of the sharpness, part of the richness]. The first two are for whoever asks for more with governor(true); the page does not: a phone can be fast and still be closed by its browser for taking too much memory
  const STEPS = [[1.6, 1.15], [1.28, 1.08], [1, 1], [.88, .85], [.77, .7], [.67, .58], [.58, .48], [.5, .4]];
  /** governor(extra): feed(ms, rest) for every frame, rest = the pause asked for before it; returns true when `at` has changed. Down after 14 slow frames, up only after
   *  a long quiet time, and never again to a step that was too much twice */
  function governor(extra) {
    const top = extra ? 0 : 2, slow = 14, calm = 150; let list = [], good = 0, since = 1e9, up = false; const fails = STEPS.map(() => 0);
    const g = { at: 2, floor: false, sharp: () => STEPS[g.at][0], rich: () => STEPS[g.at][1], reset() { g.at = 2; list = []; good = 0; fails.fill(0); g.floor = false; },
      feed(ms, rest = 0) {
        if (!(ms > 0) || ms > 1500) return false; list.push(ms - rest / 2); since++; if (list.length < slow) return false; const mid = list.slice().sort((a, b) => a - b)[slow >> 1]; list = [];
        g.floor = false; if (mid > 36) { good = 0; if (up && since < 200) fails[g.at]++; up = false; if (g.at === STEPS.length - 1) { g.floor = mid > 70; return false; } g.at = Math.min(STEPS.length - 1, g.at + (mid > 110 ? 3 : mid > 60 ? 2 : 1)); since = 0; return true; }
        if (mid < 25) { good += slow; if (good >= calm && g.at > top && fails[g.at - 1] < 2) { g.at--; good = 0; since = 0; up = true; return true; } } else good = 0; return false;
      } }; return g;
  }
  /** after(level): the level to use when the last visit ended badly */
  const after = level => Math.max(0, level > 1 ? 1 : level - 1);
  const api = { LEVELS, STEPS, guess, governor, after, now: LEVELS[3] }; if (typeof module !== 'undefined' && module.exports) module.exports = api; root.TerrainPower = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
