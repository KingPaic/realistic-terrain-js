// realistic-terrain-js: public API.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, core = node ? require('./core.js') : root.creaRilievo, ex = node ? require('./export.js') : root.TerrainExport;
  const TYPES = { mountains: 'catena', hills: 'colline', coast: 'costa', continent: 'continente', pangea: 'pangea', islands: 'isole', fjords: 'fiordi', canyon: 'canyon', atoll: 'atollo', amazon: 'amazzonia', word: 'scritta' };
  // columns, rows, metres per cell
  const SIZES = { S: [201, 133, 25], M: [401, 265, 25], L: [601, 397, 25], '100km': [901, 595, 1000 / 9], '1000km': [1001, 661, 1000] };
  // Big maps: the erosion runs on 25 m cells, then lengths and heights are stretched. top: height of a full-scale peak, metres
  const BIG = { '100km': { level: 1, top: { atoll: 900, amazon: 975, canyon: 2300, fjords: 1900, islands: 2600, word: 2600, other: 3400 } }, '1000km': { level: 2, top: { islands: 4200, word: 4200, other: 5600 } } };
  /** generateTerrain({ type, seed, size ('S' | 'M' | 'L' | '100km' | '1000km') | width+height, cellSize, word, plains, riverArea })
   *  -> { type, seed, width, height, cellSize, heights: Float32Array (metres, sea <= 0, row by row from the top left),
   *       maxHeight, landShare, stretch (how much flatter than a 10 km map: multiply heights by it for a similar look), rivers: [{ order, points: [[x, y, upstreamKm2, metres], ...] }], flow: Float32Array (upstream km2 per cell) } */
  function generateTerrain(o) {
    o = Object.assign({ type: 'mountains', seed: 1, size: 'M', plains: false }, o);
    if (!TYPES[o.type]) throw new Error('Unknown type "' + o.type + '". Use: ' + Object.keys(TYPES).join(', '));
    const s = SIZES[o.size] || SIZES.M, W = o.width | 0 || s[0], H = o.height | 0 || s[1], big = BIG[o.size], C = +o.cellSize || s[2]; if (big && !(big.top[o.type] || o.type in { mountains: 1, continent: 1, pangea: 1 })) throw new Error('"' + o.type + '" does not exist at ' + o.size + ': use mountains, continent, pangea, islands or word'); if (W < 64 || H < 64 || W * H > 4e6 || !(C > 0)) throw new Error('Size must be 64x64 to 4 million cells, cellSize > 0');
    const k = TYPES[o.type], opt = { pianure: !!o.plains && !big, grande: big ? big.level : 0 }, G = big ? 25 : C, flat = o.type in { canyon: 1, atoll: 1, amazon: 1 }, seed = o.seed | 0, e = k === 'catena' ? core.prova.catena(seed, W, H, G, opt) : k === 'colline' || k === 'costa' ? core.prova[k](seed, W, H, G) : k === 'canyon' && !opt.pianure ? core.prova.canyon(seed, W, H, G) : k === 'isole' && !opt.pianure && !big ? core.prova.arcipelago(seed, W, H, G) : k === 'fiordi' && !opt.pianure && !big ? core.prova.fiordi(seed, W, H, G) : k === 'amazzonia' ? core.prova.amazzonia(seed, W, H, G) : k === 'scritta' ? core.prova.scritta(seed, W, H, G, String(o.word || 'HELLO'), opt) : core(seed, k, W, H, G, opt);
    let hi = 0; for (const v of e) if (v > hi) hi = v;
    // big maps: the highest point gets a real height for that scale, 80 to 100% of the maximum depending on the seed
    const up = !big ? 1 : flat ? big.top[o.type] / 650 : (big.top[o.type] || big.top.other) * (0.8 + 0.2 * Math.abs(seed * 0.618034 % 1)) / ((hi - 0.43) / 0.57 * 650);
    const z = new Float32Array(e.length); let max = 0, land = 0; for (let i = 0; i < z.length; i++) { z[i] = e[i] > 0.43 ? (e[i] - 0.43) / 0.57 * 650 * up : Math.min(-0.5, (e[i] - 0.43) / 0.43 * 120); if (z[i] > max) max = z[i]; if (z[i] > 0) land++; }
    const f = core.fiumi(z, W, H, C, o.riverArea || 640 * C * C / 1e6);
    return { type: o.type, seed, width: W, height: H, cellSize: C, heights: z, maxHeight: max, stretch: C / 25 / up, landShare: land / z.length, rivers: f.fiumi.map(r => ({ order: r.ordine, points: r.punti })), flow: f.area };
  }
  const api = Object.assign({ generateTerrain, TYPES: Object.keys(TYPES), SIZES }, ex);
  if (node) module.exports = api; root.RealisticTerrain = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
