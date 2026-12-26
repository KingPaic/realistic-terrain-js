// High mountains. Above a certain height frost, not rivers, gives the shape: faces stand up, crack along vertical joints into towers and pillars, and what
// falls lies at their foot as cones of scree. This pass comes after the erosion and touches only the land above that height. See MATH.md, "High mountains".
//   crags(t): changes t.heights, returns { from, wall: Uint8Array, scree: Uint8Array, cleft: Uint8Array } (0 to 255) or null where there is no high mountain
(function (root) {
  'use strict';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const WA = .6, BL = .2, BI = 220;   // height of the walls and of the towers, width of a block in metres: tuned on the Sella (Dolomites) and on Valtellina
  const KIND = { mountains: 1, continent: 1, pangea: 1, word: .8, fjords: .55 };
  /** Ice gathers above the snow line, creeps downhill and melts below it. Where it flows it digs: a bowl at the head, then a valley with a round bottom.
      Where it ends its water comes out all at once: that is where the mountain streams begin. on: 255 under ice; melt: water, as km2 of rain */
  function glaciers(z, W, H, C, from, E, S, noise) {
    const N = W * H, on = new Uint8Array(N), melt = new Float32Array(N), q = new Float32Array(N), peak = new Float32Array(N), line = from + .26 * E, list = [], km = C * C / 1e6; for (let i = 0; i < N; i++) { const x = i % W; if (z[i] > from - .45 * E && x && x < W - 1 && i > W && i < N - W) list.push(i); } list.sort((a, b) => z[b] - z[a]);
    const bed = Float32Array.from(z); for (const i of list) bed[i] += .30 * E * (noise(i % W / 9, (i / W | 0) / 9, 31) - .5) + .10 * E * (noise(i % W / 4, (i / W | 0) / 4, 32) - .5); list.sort((a, b) => bed[b] - bed[a]);   // the bed is uneven, so the ice winds down
    const near = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1], least = Math.max(.02, 14 * km), next = new Int32Array(N).fill(-1); for (const i of list) { q[i] += z[i] > line ? km : -km * 5 * (line - z[i]) / (.3 * E); if (q[i] <= 0) { q[i] = 0; continue; } peak[i] = Math.max(peak[i], q[i]); let b = -1, m = 0; near.forEach((d, k) => { const v = (bed[i] - bed[i + d]) / (k > 3 ? 1.414 : 1); if (v > m) { m = v; b = i + d; } }); if (b < 0) continue; next[i] = b; q[b] += q[i]; peak[b] = Math.max(peak[b], peak[i]); }
    const was = Float32Array.from(z), thin = i => smooth(.7 * least, 2.6 * least, q[i]), under = Float32Array.from(z); for (let k = list.length - 1; k >= 0; k--) { const i = list[k], n = next[i]; if (q[i] < least) continue; const d = Math.min(.17 * E, 95 / S * Math.pow(q[i], .3)) * thin(i); under[i] = was[i] - d; if (n >= 0) under[i] = Math.max(under[i], under[n] + .015 * C / S); }   // from the snout up: the bed always goes down towards the end, so the ice leaves no pit
    for (const i of list) { if (q[i] < least) continue; const w = 170 * Math.pow(q[i], .33) * Math.max(1, C / 40) * (.6 + .4 * thin(i)), d = Math.max(2 / S, was[i] - under[i]), R = Math.ceil(1.7 * w / C), x = i % W, y = i / W | 0, floor = under[i]; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const l = Math.hypot(a, b) * C / w, j = Y * W + X; if (l > 1.7) continue; const v = floor + d * l * l; if (v < z[j]) z[j] = v; if (l < .75) on[j] = Math.max(on[j], 255 * smooth(.75, .5, l)); }
      if (next[i] < 0 || q[next[i]] < least) melt[next[i] < 0 ? i : next[i]] += 208 * km + 3 * peak[i]; }
    for (let g = 0; g < 4; g++) { const p = Float32Array.from(z); for (const i of list) if (on[i] > 20) { const m = (p[i - 1] + p[i + 1] + p[i - W] + p[i + W]) / 4; z[i] += (m - p[i]) * .7 * Math.min(1, on[i] / 120); } }
    return { on, melt };
  }
  function crags(t) {
    const { width: W, height: H, heights: z, cellSize: C } = t, N = W * H, much = KIND[t.type], S = t.stretch || 1; if (!much || C > 200) return null; let top = 0; for (const v of z) if (v > top) top = v; if (top * S < 260) return null;
    const hash = (x, y, k) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(t.seed * 7 + k, 974634577) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    const noise = (x, y, k) => { const a = Math.floor(x), b = Math.floor(y); let u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(a, b, k) * (1 - u) + hash(a + 1, b, k) * u) * (1 - v) + (hash(a, b + 1, k) * (1 - u) + hash(a + 1, b + 1, k) * u) * v; };
    // blocks between the joints of the rock: distance to the middle of the block and to the nearest joint, and a number for the block
    const block = (x, y, k) => { const a = Math.floor(x), b = Math.floor(y); let f = 9, g = 9, id = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = a + i, q = b + j, d = Math.hypot(p + .1 + .8 * hash(p, q, k) - x, q + .1 + .8 * hash(p, q, k + 1) - y); if (d < f) { g = f; f = d; id = hash(p, q, k + 2); } else if (d < g) g = d; } return [f, g - f, id]; };
    const rough = new Uint8Array(N), from = .54 * top, E = top - from, big = Math.max(BI, 5 * C) / C, o = Float32Array.from(z), cleft = new Uint8Array(N), zone = new Float32Array(N);
    const ice = glaciers(o, W, H, C, from, E, S, noise);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, h = o[i], still = 1 - ice.on[i] / 255; if (h < from - .12 * E) continue; const wx = x + (noise(x / 7, y / 7, 1) - .5) * 5, wy = y + (noise(x / 7, y / 7, 2) - .5) * 5, A = block(wx / big, wy / big, 10), B = block(wx / big * 2.3 + 7, wy / big * 2.3, 20);
      const u = (h - from) / E + (noise(x / 22, y / 22, 3) - .5) * .24 + (A[2] - .5) * .16; if (u <= 0) continue; const m = smooth(.04, .34, u) * much * (.12 + .88 * still); zone[i] = smooth(0, .16, u);
      // the height above the foot: gentle at first, then a wall three times as steep, then the slope of the top
      const w = u < .12 ? 0 : u < .42 ? (u - .12) ** 2 / .3 * .9 : .27 + (u - .42) * .62, joint = Math.exp(-A[1] / .13), joint2 = Math.exp(-B[1] / .12), wild = .65 + .7 * noise(x / 40, y / 40, 4);
      o[i] = h + E * WA * much * wild * w * (.45 + .55 * still) + E * BL * m * wild * ((A[2] - .45) * .34 + (B[2] - .5) * .15 + (.34 - A[0]) * .16 - joint * .20 - joint2 * .09); cleft[i] = 255 * m * Math.min(1, joint * .9 + joint2 * .5);
    }
    // loose rock does not stay above its angle of rest: from every foot of a wall a cone spreads downhill, larger below the clefts
    const at = (x, y) => o[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)], cone = new Float32Array(N).fill(-1e9), rest = .66 / S * C, wall = new Uint8Array(N), scree = new Uint8Array(N), steep = i => { const x = i % W, y = i / W | 0; return Math.hypot(at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)) / 2 / C * S; };
    for (let i = 0; i < N; i++) if (zone[i] > .2 && ice.on[i] < 60 && steep(i) > .75) { const x = i % W, y = i / W | 0; let lo = 1e9; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) lo = Math.min(lo, at(x + a, y + b)); cone[i] = lo + (o[i] - lo) * (.10 + .55 * cleft[i] / 255 + .25 * noise(x / 5, y / 5, 5)); }
    for (let g = 0; g < 2; g++) { for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; cone[i] = Math.max(cone[i], cone[i - 1] - rest, cone[i - W] - rest, cone[i - W - 1] - rest * 1.414, cone[i - W + 1] - rest * 1.414); } for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; cone[i] = Math.max(cone[i], cone[i + 1] - rest, cone[i + W] - rest, cone[i + W + 1] - rest * 1.414, cone[i + W - 1] - rest * 1.414); } }
    for (let i = 0; i < N; i++) { if (z[i] <= 0) continue; const add = clamp(cone[i] - o[i], 0, .14 * E); if (add > 0 && z[i] > from - .3 * E) { o[i] += add; scree[i] = 255 * smooth(0, .035 * E, add); } }
    // no pits: ice and loose rock fill every hollow without a way out, up to its lowest rim (sweeps in the four corners' directions)
    { const f = new Float32Array(N), low = from - .5 * E, near = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1], e = .004 * C / S, list = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (x && y && x < W - 1 && y < H - 1 && o[i] > low && z[i] > 0) { f[i] = 1e9; list.push(i); } else f[i] = o[i]; }
      for (let g = 0; g < 200; g++) { let n = 0; for (let k = 0; k < list.length; k++) { const i = list[g & 1 ? list.length - 1 - k : k]; if (f[i] <= o[i]) continue; let m = 1e9; for (const d of near) if (f[i + d] < m) m = f[i + d]; m = Math.max(o[i], m + e); if (m < f[i] - 1e-3) { f[i] = m; n++; } } if (!n) break; } for (const i of list) if (f[i] < 1e8) o[i] = f[i]; }
    for (let i = 0; i < N; i++) { if (z[i] > 0) z[i] = Math.max(.6, o[i]); } for (let i = 0; i < N; i++) { const x = i % W, y = i / W | 0, k = Math.hypot(at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)) / 2 / C * S; wall[i] = 255 * smooth(.02, .3, zone[i]) * smooth(.62, 1.05, k) * (1 - .8 * scree[i] / 255); }
    for (let i = 0; i < N; i++) rough[i] = 255 * Math.max(wall[i] / 255, .5 * smooth(.35, .9, zone[i])) * (1 - .8 * scree[i] / 255) * (1 - ice.on[i] / 255);
    // ground broken by frost is bare rock down to its foot: grass does not hold on it. A smooth ridge keeps its grass. Broken: the bumps left after a plane through the neighbours is taken away
    const jag = new Float32Array(N), sum = new Float32Array(N); for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; if (z[i] < from - .3 * E || z[i] <= 0) continue; for (const d of [1, 2]) for (const q of [d, d * W, d * W + d, d * W - d]) jag[i] = Math.max(jag[i], Math.abs(z[i + q] + z[i - q] - 2 * z[i]) / (2 * d * C) * S); }
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; let m = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) m += jag[i + b * W + a]; sum[i] = m / 9; } for (let i = 0; i < N; i++) if (sum[i]) { const k = smooth(.09, .2, sum[i]) * smooth(.03, .16, zone[i]) * (1 - ice.on[i] / 255) * (1 - .8 * scree[i] / 255); wall[i] = Math.max(wall[i], 255 * k); rough[i] = Math.min(rough[i], Math.max(40, wall[i])); }
    return { from, wall, scree, cleft, rough, bare: new Uint8Array(N), ice: ice.on, melt: ice.melt };
  }
  /** relief finer than the cells of the map, for drawing: chip(seed)(x, y, d) = metres to add at a point in metres; d: distance between the points of the mesh.
      Every block between two joints has weathered to its own height, and the joints are open cracks */
  function chip(seed) {
    const h = (x, y, k) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed * 7 + k, 974634577) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    return (x, y, d) => { let o = 0; for (const [s, high, k] of [[62, 16, 3], [27, 7.5, 9], [11, 3, 17]]) { if (s < d * 1.6) break; const X = x / s, Y = y / s, a = Math.floor(X), b = Math.floor(Y); let f = 9, g = 9, id = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = a + i, q = b + j, l = Math.hypot(p + .1 + .8 * h(p, q, k) - X, q + .1 + .8 * h(p, q, k + 1) - Y); if (l < f) { g = f; f = l; id = h(p, q, k + 2); } else if (l < g) g = l; } o += high * ((id - .5) * smooth(0, .22, g - f) + .35 * (.4 - f) - .30 * smooth(.16, 0, g - f)); } return o; };
  }
  const api = { crags, chip }; if (typeof module !== 'undefined' && module.exports) module.exports = api; root.TerrainCrags = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
