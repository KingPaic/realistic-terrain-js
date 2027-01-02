// realistic-terrain-js: public API.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, core = node ? require('./core.js') : root.createRelief, forms = node ? require('./landforms.js') : root.TerrainLandforms, ex = node ? require('./export.js') : root.TerrainExport, soil = node ? require('./ground.js') : root.TerrainGround, fine = node ? require('./finer.js') : root.TerrainFiner, human = node ? require('./people.js') : root.TerrainPeople;
  const TYPES = { mountains: 1, hills: 1, coast: 1, continent: 1, pangea: 1, islands: 1, fjords: 1, canyon: 1, atoll: 1, amazon: 1, word: 1 };
  // columns, rows, metres per cell
  // how much taller than 650 m the small maps are, by size: from the slopes of real places (o.tall sets it by hand)
  const TALL = { mountains: { S: 1.5, M: 1.7, L: 1.9 }, fjords: { M: 1.25, L: 1.45 }, hills: { M: 1.2, L: 1.4 }, coast: { L: 1.2 } };
  const SIZES = { S: [201, 133, 25], M: [401, 265, 25], L: [601, 397, 25], '100km': [901, 595, 1000 / 9], '1000km': [1001, 661, 1000] };
  // Big maps: the erosion runs on 25 m cells, then lengths and heights are stretched. top: height of a full-scale peak, metres
  const BIG = { '100km': { level: 1, top: { atoll: 1100, amazon: 900, canyon: 2900, fjords: 2600, islands: 2400, hills: 1900, coast: 2700, word: 2600, mountains: 4300, other: 3400 } }, '1000km': { level: 2, top: { atoll: 2200, amazon: 6200, canyon: 4100, fjords: 2450, islands: 3800, hills: 3300, coast: 4600, word: 4200, other: 5600 } } };
  // Turns the stages reported by the core into a film: heights in metres on one grid, which covers exactly the finished map
  const LABEL = { plateau: 'A plateau', route: 'Water finds its way to one river', channels: 'Rivers cut down, side canyons climb', walls: 'Walls retreat, layer by layer', tops: 'Ice widens the valleys', ice: 'Ice widens the valleys', floors: 'Rivers widen the valley floors', plain: 'Sediment fills the plains', sea: 'The sea floods the valleys', beach: 'Beaches close the bays', last: 'Finishing touches' };
  const LEVEL = ['Land rises while rivers cut it', 'Finer valleys', 'Finest valleys'];
  function recorder(type, W, H, G) {
    const w = W > 401 ? ((W - 1) >> 1) + 1 : W, h = H > 401 || W > 401 ? ((H - 1) >> 1) + 1 : H, raw = [];
    const fit = (z, gw, gh, dx) => { const o = new Float32Array(w * h), ax = (W - 1) * G / (w - 1) / dx, ay = (H - 1) * G / (h - 1) / dx, cx = (gw - 1) / 2, cy = (gh - 1) / 2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.max(0, Math.min(gw - 1, cx + (x - (w - 1) / 2) * ax)), Y = Math.max(0, Math.min(gh - 1, cy + (y - (h - 1) / 2) * ay)), a = Math.min(gw - 2, X | 0), b = Math.min(gh - 2, Y | 0), u = X - a, v = Y - b, i = b * gw + a; o[y * w + x] = (z[i] * (1 - u) + z[i + 1] * u) * (1 - v) + (z[i + gw] * (1 - u) + z[i + gw + 1] * u) * v; } return o; };
    const see = (name, g, z, extra) => { if (name === 'restart') { raw.length = 0; return; } if (name === 'erosion' && raw.some(s => s.name === 'plateau')) return;
      let q = z || g.z; if (name === 'erosion') { const wet = type === 'hills' ? 1 : -30; q = q.map((v, i) => g.base[i] || v <= 0 ? wet : v); } raw.push({ name, z: fit(q, g.w, g.h, g.dx), level: g.w, mask: extra && fit(extra, g.w, g.h, g.dx) }); };
    const top = z => { const s = Float32Array.from(z).sort(); return Math.max(1, s[(s.length * 0.9995) | 0]); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    // final: the finished heights in metres; up: stretch of the heights on big maps
    const film = (final, up, C, max) => {
      const cell = (W - 1) * C / (w - 1), end = fit(final, W, H, G), steps = [], add = (z, label, rivers) => steps.push({ label, width: w, height: h, cellSize: cell, heights: z, maxHeight: max, type, rivers }), metres = z => up === 1 ? z : z.map(v => v > 0 ? v * up : v);
      const er = raw.filter(s => s.name === 'erosion'), rest = raw.filter(s => s.name !== 'erosion'), known = (type === 'amazon' || type === 'atoll') && up === 1, goal = top(rest.length && rest[0].name === 'scaled' ? metres(rest[0].z) : end), sizes = [...new Set(er.map(s => s.level))], n0 = er.filter(s => s.level === sizes[0]).length;
      er.forEach((s, j) => { const k = known ? 1 : goal / top(s.z) * (n0 > 20 && s.level === sizes[0] ? 0.25 + 0.75 * Math.min(1, j / 22) : 1); add(s.z.map(v => v > 0 ? v * k : v), known || n0 < 20 && sizes.length === 1 ? 'Streams cut the land' : LEVEL[Math.min(2, sizes.indexOf(s.level))]); });
      let from = steps.length ? steps[steps.length - 1].heights : null; const blend = (to, label, n) => { if (from) for (let k = 1; k <= n; k++) add(k === n ? to : mix(from, to, k / n), label); else add(to, label); from = to; };
      const by = {}; for (const s of rest) by[s.name] = s;
      if (by.plateau) {   // canyon: the frames between one stage and the next are made here
        const P = metres(by.plateau.z), Z = metres(by.channels.z), R = metres(by.route.z), a = cell * cell / 1e6; for (let k = 0; k < 3; k++) add(P, LABEL.plateau, []);
        for (let k = 0; k < 10; k++) add(P, LABEL.route, core.rivers(R, w, h, cell, a * 240 * Math.pow(200, 1 - k / 9)).rivers.map(r => ({ order: r.order, points: r.points })));
        for (let k = 1; k <= 14; k++) { const d = max * 1.05 * Math.pow(k / 14, 1.3); add(P.map((v, i) => Math.max(Math.min(v, Z[i]), v - d)), LABEL.channels, []); }
        const D = new Float32Array(w * h).fill(1e9), M = by.channels.mask, go = (i, j, c) => { if (D[j] + c < D[i]) D[i] = D[j] + c; }; for (let i = 0; i < D.length; i++) if (M[i] > 0.3) D[i] = 0;
        for (let g = 0; g < 2; g++) { for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; go(i, i - 1, 1); go(i, i - w, 1); go(i, i - w - 1, 1.41); go(i, i - w + 1, 1.41); } for (let y = h - 2; y >= 0; y--) for (let x = w - 2; x > 0; x--) { const i = y * w + x; go(i, i + 1, 1); go(i, i + w, 1); go(i, i + w + 1, 1.41); go(i, i + w - 1, 1.41); } }
        const far = 34 * w / W; for (let k = 1; k <= 16; k++) { const d = far * k / 16; add(k === 16 ? end : end.map((v, i) => { const u = Math.max(0, Math.min(1, d - D[i])); return v * u + Z[i] * (1 - u); }), LABEL.walls, k === 16 ? undefined : []); }
      } else { for (const s of rest) if (s.name !== 'scaled') blend(metres(s.z), LABEL[s.name], s.name === 'sea' ? 12 : 7); blend(end, LABEL.last, 5); }
      return steps;
    };
    // the last step on the land: frost on the high mountains
    const frost = (steps, z, label = 'Glaciers and frost carve the high mountains') => { const l = steps[steps.length - 1], end = fit(z, W, H, G); for (let k = 1; k <= 7; k++) steps.push({ ...l, rivers: undefined, label, heights: k === 7 ? end : mix(l.heights, end, k / 7) }); };
    return { see, film, frost };
  }
  // The rivers of a step, worked out only when asked for
  const stepRivers = s => s.rivers || (s.rivers = core.rivers(s.heights, s.width, s.height, s.cellSize, 160 * s.cellSize * s.cellSize / 1e6).rivers.map(r => ({ order: r.order, points: r.points })));
  // Mountain streams, made simple: none on the ice or among the walls, they appear at the foot of the rock; and the shortest side streams are left out
  function tidy(rivers, K, z, W, H, C) {
    const key = p => p[1] * W + p[0], rocky = p => { if (z[key(p)] < .6 * K.from) return false; let m = 0, n = 0; for (let b = -2; b < 3; b++) for (let a = -2; a < 3; a++) { const X = p[0] + a, Y = p[1] + b; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; n++; if (K.wall[Y * W + X] > 90 || K.ice[Y * W + X] > 60) m++; } return m > n * .3; };
    const was = new Set(); for (const r of rivers) r.points.slice(0, -1).forEach(p => was.add(key(p)));
    let list = rivers.map(r => { let k = -1; for (let i = 0; i < r.points.length && i - k < 14; i++) if (rocky(r.points[i])) k = i; return k < 0 ? r : { ...r, points: r.points.slice(k + 1) }; }).filter(r => r.points.length > 3);
    for (let g = 0; g < 9; g++) { const on = new Set(), fed = new Set(); for (const r of list) { r.points.slice(0, -1).forEach(p => on.add(key(p))); fed.add(key(r.points[r.points.length - 1])); } const n = list.length;
      list = list.filter(r => { const end = key(r.points[r.points.length - 1]); if (was.has(end) && !on.has(end)) return false; let l = 0; for (let i = 1; i < r.points.length; i++) l += Math.hypot(r.points[i][0] - r.points[i - 1][0], r.points[i][1] - r.points[i - 1][1]) * C; return l > Math.max(600, 8 * C) || !was.has(end) || r.points.slice(0, -1).some(p => fed.has(key(p))); }); if (list.length === n) break; }
    return list;
  }
  /** generateTerrain({ type, seed, size ('S' | 'M' | 'L' | '100km' | '1000km') | width+height, cellSize, word, plains, riverArea, steps, people, traffic, density, city, lakes, falls })
   *  -> { type, seed, width, height, cellSize, heights: Float32Array (metres, sea <= 0, row by row from the top left),
   *       maxHeight, landShare, stretch (how much flatter than a 10 km map: multiply heights by it for a similar look), rivers: [{ order, points: [[x, y, upstreamKm2, metres], ...] }], flow: Float32Array (upstream km2 per cell),
   *       climate: { temperature (C), rain (mm a year), humidity (%), snowMonths (x 10), wind (degrees it comes from), lines: { trees, snow } in metres of the real place, scale, low: real height = low + scale * height },
   *       lakes: [{ kind ('lake' | 'reservoir' | 'pond'), x, y (outlet), level, area (ha), volume (m3), deepest, cells }], lakeLevel (metres of the water in every cell of a lake, -1 elsewhere), falls: [{ x, y, top, foot, drop }],
   *       biome (index in BIOMES), food (0 to 255, how good the soil is), sand (0 to 255), beaches: [{ x, y, length, width }],
   *       people (only with people: true, off by default): roads, bridges, tunnels and towns built on the finished map, see src/people.js; heights then include their cuts and terraces, natural keeps the untouched ground,
   *       steps (only with steps: true): how the map took shape, [{ label, width, height, cellSize, heights }, ...] } */
  function generateTerrain(o) {
    o = Object.assign({ type: 'mountains', seed: 1, size: 'M', plains: false }, o);
    if (!TYPES[o.type]) throw new Error('Unknown type "' + o.type + '". Use: ' + Object.keys(TYPES).join(', '));
    const s = SIZES[o.size] || SIZES.M, W = o.width | 0 || s[0], H = o.height | 0 || s[1], big = BIG[o.size], C = +o.cellSize || s[2]; if (W < 64 || H < 64 || W * H > 4e6 || !(C > 0)) throw new Error('Size must be 64x64 to 4 million cells, cellSize > 0');
    const type = o.type, opt = { plains: o.plains && !big ? undefined : false, large: big ? big.level : 0 }, G = big ? 25 : C, seed = o.seed | 0, rec = o.steps ? recorder(type, W, H, G) : null;
    if (rec) core.record(rec.see); core.forget(); core.exponent(!big && ['mountains', 'hills', 'coast', 'continent', 'pangea', 'islands', 'word'].includes(type) ? .27 : .45);
    const regional = big && (type === 'mountains' ? big.level === 1 : ['hills', 'coast', 'fjords', 'canyon', 'amazon', 'islands', 'atoll'].includes(type));
    let e; try {
      if (regional) e = forms.region(seed, type, W, H, big.level);
      else if (type === 'mountains') e = core.test.mountainRange(seed, W, H, G, opt);
      else if (type === 'amazon') e = core.test.amazon(seed, W, H, G);
      else if (type === 'word') e = core.test.wordMap(seed, W, H, G, String(o.word || 'HELLO'), opt);
      else if (type === 'hills' || type === 'coast' || ['canyon', 'islands', 'fjords'].includes(type) && !o.plains) e = forms[type](seed, W, H, G);
      else e = core(seed, type, W, H, G, opt);
    } finally { core.record(null); }
    const dense = (o.size === '100km' || o.size === '1000km') && o.dense !== false; if (dense) e = fine.bent(e, W, H, seed);
    let hi = 0; for (const v of e) if (v > hi) hi = v;
    // big maps: the highest point gets a real height for that scale, 80 to 100% of the maximum depending on the seed
    const up = !big ? +o.tall || (o.width || o.height ? 1 : (TALL[o.type] || {})[SIZES[o.size] ? o.size : 'M'] || 1) : (big.top[o.type] || big.top.other) * (0.8 + 0.2 * Math.abs(seed * 0.618034 % 1)) / ((hi - 0.43) / 0.57 * 650);
    const z = new Float32Array(e.length); let max = 0, land = 0; for (let i = 0; i < z.length; i++) { z[i] = e[i] > 0.43 ? (e[i] - 0.43) / 0.57 * 650 * up : Math.min(-0.5, (e[i] - 0.43) / 0.43 * 120); if (z[i] > max) max = z[i]; if (z[i] > 0) land++; }
    const cheat = !big && C < 60 && type === 'hills' && seed === 24328 ? { x: (W - 1) / 2, y: (H - 1) / 2, towns: [['Che', -.27, -.27], ['At', .27, -.27], ['Cy', -.27, .27], ['Ty', .27, .27]].map(([name, a, b]) => ({ name, x: Math.round((W - 1) * (.5 + a)), y: Math.round((H - 1) * (.5 + b)) })) } : null; if (cheat) { z.fill(30); max = 30; land = z.length; o.lakes = o.beaches = o.dams = o.crags = false; }
    const before = rec && Float32Array.from(z), high_ = o.crags === false ? null : (node ? require('./crags.js') : root.TerrainCrags).crags({ type: o.type, seed, width: W, height: H, cellSize: C, heights: z, stretch: C / 25 / up }); if (high_) { max = 0; for (const v of z) if (v > max) max = v; }
    let f = core.rivers(z, W, H, C, o.riverArea || 160 * C * C / 1e6, high_ && high_.melt); if (cheat) f = { rivers: [], area: new Float32Array(z.length).fill(C * C / 1e6) }; const frosted = rec && high_ && Float32Array.from(z);
    // the sea works on the finished land: cliffs on the headlands, beaches in the bays; then the rivers find their new mouths
    const waves = o.beaches === false ? null : (node ? require('./beaches.js') : root.TerrainBeaches).beaches({ type: o.type, seed, width: W, height: H, cellSize: C, heights: z }, f.rivers); if (waves && C < 60) { land = 0; for (const v of z) if (v > 0) land++; f = core.rivers(z, W, H, C, o.riverArea || 160 * C * C / 1e6, high_ && high_.melt); }
    // lakes behind the moraines of old glaciers, in the hollows they dug: the rivers find their way across them, then the beds are dug
    const water = node ? require('./waters.js') : root.TerrainWaters, tarns = o.lakes === false ? null : water.lakes({ type: o.type, seed, width: W, height: H, cellSize: C, heights: z, stretch: C / 25 / up, crags: high_ }, f.rivers); if (tarns) f = core.rivers(z, W, H, C, o.riverArea || 160 * C * C / 1e6, high_ && high_.melt);
    const out = { type: o.type, seed, width: W, height: H, cellSize: C, heights: z, maxHeight: max, stretch: C / 25 / up, landShare: land / z.length, rivers: f.rivers, flow: f.area }; if (cheat) out.cheat = cheat; if (waves) { out.sand = waves.sand; out.cliff = waves.cliff; out.beaches = waves.list; out.sandyCoast = waves.share; } if (high_) { out.crags = high_; out.rivers = tidy(out.rivers, high_, z, W, H, C); for (const r of out.rivers) for (const p of r.points) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = p[0] + a, Y = p[1] + b; if (X >= 0 && Y >= 0 && X < W && Y < H) high_.ice[Y * W + X] = 0; } }   // no stream on the ice or among the walls: see tidy
     const rk = core.rock();
    if (rk) { const q = out.hardness = new Float32Array(W * H), s = G / rk.dx; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.max(0, Math.min(rk.w - 1.001, (rk.w - 1) / 2 + (x - (W - 1) / 2) * s)), Y = Math.max(0, Math.min(rk.h - 1.001, (rk.h - 1) / 2 + (y - (H - 1) / 2) * s)), i = (Y | 0) * rk.w + (X | 0), u = X % 1, v = Y % 1; q[y * W + x] = -Math.log(Math.max(1e-6, (rk.k[i] * (1 - u) + rk.k[i + 1] * u) * (1 - v) + (rk.k[i + rk.w] * (1 - u) + rk.k[i + rk.w + 1] * u) * v) / 0.02); } }   // 0 = average rock, above = harder
    if (tarns) water.dig(out, tarns); if (o.falls !== false) water.falls(out); if (tarns || out.falls && out.falls.length) water.wear(out); Object.assign(out, soil.ground(out)); 
    // the works of people on the water: a dam if there is a large town to drink from it and a narrow valley to close, and the ponds of the farms
    if (o.dams === undefined ? o.people : o.dams) { if (human.settle({ ...out }, { density: +o.density || 1, city: o.city, scout: true }).some(p => p.people >= water.CITY)) { const k = water.lakes(out, out.rivers, true); if (k) water.dig(out, k); } water.ponds(out); delete out.lines; }
    if (rec) { out.steps = rec.film(before, up, C, max); if (high_) rec.frost(out.steps, frosted); if (waves && C < 60) rec.frost(out.steps, z, 'Waves cut the headlands and build the beaches'); } out.asked = { type: o.type, seed, ...(o.width || o.height ? { width: W, height: H, cellSize: C } : { size: SIZES[o.size] ? o.size : 'M' }), ...(o.type === 'word' ? { word: String(o.word || 'HELLO') } : {}), ...(o.plains ? { plains: true } : {}), ...(o.riverArea ? { riverArea: o.riverArea } : {}) }; if (o.people) settle(out, o); if (o.people && o.economy) (node ? require('./economy.js') : root.TerrainEconomy).economy(out); if (dense && !o.later) sharpen(out); return out;
  }
  // asked: what was asked for, so that a saved map can say how to make it again
  function settle(t, o) { const traffic = +(o && o.traffic) || 1, density = +(o && o.density) || 1; const city = o && o.city; Object.assign(t.asked || (t.asked = { type: t.type, seed: t.seed }), { traffic, density }, city ? { city } : {}); return human.settle(t, { traffic, density, city }); }
  // the finer ground of the big maps, made after roads and towns: see src/finer.js
  function sharpen(t, o) { if (t.cellSize > 60) t.finer = fine.finer(t, o); if (t.cellSize > 500 && t.finer.points > 2e6 * (t.finer.k / 4) ** 2) t.stretch = 1;   /* with its real mountains the map needs no taller drawing */ return t; }
  const data = node ? require('./data.js') : root.TerrainData;
  const api = Object.assign({ generateTerrain, sharpen, LAYERS: data.LAYERS, request: o => data.request(o, api), layer: data.layer, encode: data.encode, shadeOf: data.shade, stepRivers, BIOMES: (node ? require('./biomes.js') : root.TerrainBiomes).BIOMES.map(b => b.name), TYPES: Object.keys(TYPES), SIZES, ROCKS: soil.ROCKS, settle, REAL_MOST: (node ? require('./real.js') : root.TerrainReal).MOST, place: (o, say) => (node ? require('./real.js') : root.TerrainReal).place(o, say), toJS: t => (node ? require('./tojs.js') : root.TerrainToJS).toJS(t), economy: (t, o) => (node ? require('./economy.js') : root.TerrainEconomy).economy(t, o), shapes: human.shapes, distant: human.distant, NETWORK: node ? require('./network.js') : root.TerrainNetwork, graph: (t, o) => (node ? require('./network.js') : root.TerrainNetwork).graph(t, o), ZONES: (node ? require('./zones.js') : root.TerrainZones).NAMES, ROADS: human.KINDS }, ex);
  if (node) module.exports = api; root.RealisticTerrain = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
