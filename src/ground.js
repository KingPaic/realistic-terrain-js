// What the ground is made of and what grows on it. The mix of rocks and plants of each map is copied from a real place (table in places.js, made
// from Macrostrat and MODIS data); where each rock goes follows the hardness that drove the erosion, so hard rock really is on the ridges.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, PLACES = node ? require('./places.js') : root.TerrainPlaces;
  // density: typical dry bulk values in t/m3. hard: 0 soft to 1 hard, orders the rocks from the easiest to the hardest to erode
  const ROCKS = [
    { name: 'loose sediment', density: 1.9, hard: 0, rgb: [170, 156, 122] }, { name: 'shale and marl', density: 2.4, hard: .2, rgb: [138, 128, 110] }, { name: 'mixed sedimentary', density: 2.45, hard: .4, rgb: [160, 144, 116] },
    { name: 'sandstone', density: 2.35, hard: .55, rgb: [176, 142, 104] }, { name: 'limestone and dolomite', density: 2.6, hard: .7, rgb: [190, 184, 168] }, { name: 'volcanic', density: 2.8, hard: .8, rgb: [96, 87, 82] }, { name: 'granite and other crystalline', density: 2.7, hard: 1, rgb: [148, 141, 135] }];
  const COVER = { forest: [46, 76, 42], savanna: [142, 138, 80], shrub: [122, 118, 80], grass: [122, 146, 74], crops: [178, 164, 100], wetland: [86, 110, 70] }, WARM = [48, 92, 42], ICE = [236, 239, 243], RED = [[0, 168, 122, 88], [.3, 178, 108, 72], [.45, 206, 158, 116], [.6, 170, 92, 62], [.8, 214, 172, 126], [1, 226, 198, 158]];
  const GREEN = Object.keys(COVER), mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  function noise(seed) { const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 974634577) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }; const v = (x, y) => { const a = Math.floor(x), b = Math.floor(y); let u = x - a, w = y - b; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - w) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * w; }; return (x, y) => (v(x, y) * 8 + v(x * 2.1 + 5, y * 2.1) * 4 + v(x * 4.3, y * 4.3 + 9) * 2 + v(x * 8.7, y * 8.7)) / 15; }
  /** ground(t) -> { place, rock: Uint8Array (index in ROCKS), plants: Float32Array (0 bare to 1 dense), colour: Uint8Array (rgb) } for a map made by generateTerrain */
  function ground(t) {
    const { width: W, height: H, heights: z, cellSize: C, maxHeight: top, flow } = t, N = W * H, list = PLACES.filter(p => p.type === t.type), all = list.length ? list : PLACES.filter(p => p.type === (t.type === 'word' ? 'islands' : t.type === 'continent' || t.type === 'pangea' ? 'mountains' : 'mountains')), k0 = Math.floor(Math.abs(Math.sin(t.seed * 12.9898) * 43758.5453) % 1 * all.length), P = all[k0];
    const n1 = noise(t.seed + 1), n2 = noise(t.seed + 2), rock = new Uint8Array(N), plants = new Float32Array(N), colour = new Uint8Array(N * 3), S = t.stretch || 1, big = S > 1.3 || C > 60, canyon = t.type === 'canyon';
    // hardness in order, cut into slices as wide as the real shares of each rock
    const hard = new Float32Array(N), q = t.hardness, lat = []; for (let i = 0; i < N; i++) { const x = i % W, y = i / W | 0; hard[i] = (q ? q[i] : 0) + .5 * (n1(x / 45, y / 45) - .5) + .12 * (n2(x / 6, y / 6) - .5); if (z[i] > 0 && i % 7 === 0) lat.push(hard[i]); } lat.sort((a, b) => a - b);
    const share = P.rocks.slice(1), tot = share.reduce((a, b) => a + b, 0) || 1, cuts = []; let s = 0; for (const v of share) { s += v / tot; cuts.push(lat[Math.min(lat.length - 1, Math.floor(s * lat.length))]); }
    const A0 = C * C / 1e6, bands = P.cover, high = big ? 1 : P.high / Math.max(1, top) * .85;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, h = z[i]; if (h <= 0) { colour.set([44, 92, 136], i * 3); continue; }
      const at = (a, b) => Math.max(0, z[clamp(b, 0, H - 1) * W + clamp(a, 0, W - 1)]), sx = (at(x + 1, y) - at(x - 1, y)) / 2 / C * S, sy = (at(x, y + 1) - at(x, y - 1)) / 2 / C * S, slope = Math.hypot(sx, sy), wet = flow ? clamp(Math.log2(flow[i] / A0 / 60) / 9, 0, 1) : 0;
      let r = 1; while (r < cuts.length && hard[i] > cuts[r - 1]) r++; while (r < 6 && !P.rocks[r]) r++; if (slope < .05 && h < top * .3 && (wet > 0 || h < top * .12) || slope < .11 && wet > .25) r = 0; rock[i] = r;
      // plants of the real place at this height and slope
      const e = clamp(h * high * (.92 + .16 * n1(x / 30 + 9, y / 30)) / 300, 0, bands.length - 1.001), b = e | 0, u = e - b, w = smooth(.3, .75, slope), get = k => { const a = bands[b], c = bands[b + 1] || a; return (a[0][k] * (1 - w) + a[1][k] * w) * (1 - u) + (c[0][k] * (1 - w) + c[1][k] * w) * u; };
      // patches: each point leans towards one kind of cover, more so where that kind is common
      let g = [0, 0, 0], sum = 0; for (let k = 0; k < 6; k++) { const v = get(k); if (v < .004) continue; const m = v * Math.exp(15 * (noiseOf(n1, n2, k, x, y) - .5)); const c = k === 0 && P.warm ? WARM : COVER[GREEN[k]]; g = [g[0] + c[0] * m, g[1] + c[1] * m, g[2] + c[2] * m]; sum += m; }
      let bare = clamp(get(6) + smooth(.55, 1.25, slope) * .85, 0, 1), ice = get(7); if (canyon) bare = clamp(.5 + 1.1 * (n2(x / 24, y / 24) - .5) + bare * .5 + smooth(.2, .7, slope) * .6 - wet * .6, .12, .97); else bare = clamp(bare + smooth(.5, .9, n2(x / 9, y / 9) + bare * .45) * .35 * smooth(.15, .6, slope), 0, 1); const p = clamp(1 - bare + wet * .25, 0, 1); plants[i] = p * (1 - ice);
      let c = ROCKS[r].rgb; if (canyon && r) { const f = clamp(h / top + .03 * (n2(x / 25, y / 25) - .5), 0, 1); let k = 1; while (k < RED.length - 1 && f > RED[k][0]) k++; const a = RED[k - 1], d = RED[k]; c = mix(a.slice(1), d.slice(1), smooth(.3, .7, (f - a[0]) / (d[0] - a[0]))); }
      const grey = .9 + .2 * n2(x / 4, y / 4); c = c.map(v => v * grey); if (sum > 0) c = mix(c, [g[0] / sum, g[1] / sum, g[2] / sum], p * .94); if (h < C * .12 * Math.min(1, 1 / S) + 2.4 && slope < .3 && !big) c = mix(c, [204, 190, 150], .5); if (ice > .02) c = mix(c, ICE, smooth(.25, .75, ice * 1.1 + .5 * (n2(x / 14, y / 14) - .5) - w * .15));
      colour[i * 3] = c[0]; colour[i * 3 + 1] = c[1]; colour[i * 3 + 2] = c[2];
    }
    return { place: P.name, rock, plants, colour };
  }
  const noiseOf = (a, b, k, x, y) => (k & 1 ? a : b)(x / 30 + k * 31.7, y / 30 + k * 17.3);
  const api = { ground, ROCKS }; if (node) module.exports = api; root.TerrainGround = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
