// The weather of a map, worked out from its mountains: temperature, rain, dampness of the air and of the soil, snow, and from these where woods can live.
// It works on real heights and real distances, so the same code runs on real terrain too: that is how it was checked (MATH.md, "Climate").
//   const w = TerrainClimate.weather({ width, height, cell, z }, PLACE);  cell in metres, z: heights of the place in metres, 0 or less for the sea
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  // lat: degrees. t: yearly mean at sea level, C. lapse: C lost for each km up. swing: half the gap between the warmest and the coldest month. rain: mm a year over flat ground there. year: share of each month, from
  // January, 1 is the average. wind: where the rain comes from, degrees from north. air: relative humidity at sea level. All but wind and air are fitted to weather stations of NOAA GHCN-Monthly v4 around each place
  const PLACES = {
    'Central Alps': { lat: 46.1, t: 14.3, lapse: 6.0, swing: 9.4, rain: 1035, wind: 200, air: .74, year: [.6, .5, .7, .9, 1.3, 1.3, 1.3, 1.4, 1, 1.2, 1.2, .7] },
    'Himalaya, Annapurna and Manaslu': { lat: 28.3, t: 25.7, lapse: 5.6, swing: 6.5, rain: 2024, wind: 170, air: .72, year: [.1, .2, .3, .5, .9, 1.9, 3, 2.5, 1.7, .6, .1, .1] },
    'Chianti, Tuscany': { lat: 43.5, t: 15, lapse: 5.4, swing: 9.3, rain: 816, wind: 235, air: .72, year: [1.3, .9, .9, .8, 1, .7, .5, .7, 1.3, 1.4, 1.5, 1.1] },
    'Appalachians': { lat: 39.5, t: 13.2, lapse: 5.4, swing: 11.7, rain: 1149, wind: 280, air: .72, year: [.9, .8, 1, 1, 1.3, 1.2, 1.2, 1.1, 1, .9, .8, .9] },
    'Cilento, Italy': { lat: 40.2, t: 17.6, lapse: 6.7, swing: 8.1, rain: 850, wind: 245, air: .72, year: [1.3, 1.1, 1, 1.1, .7, .5, .3, .5, .9, 1.3, 1.7, 1.6] },
    'Galicia, Spain': { lat: 42.7, t: 15.1, lapse: 5.4, swing: 5.5, rain: 1511, wind: 225, air: .79, year: [1.6, 1.3, 1, 1, .9, .5, .3, .3, .7, 1.4, 1.5, 1.6] },
    'Big Sur, California': { lat: 36, t: 15.3, lapse: 3.5, swing: 6, rain: 437, wind: 225, air: .72, year: [2.4, 2.3, 2, .8, .3, .1, 0, 0, .2, .5, 1.3, 2] },
    'Grand Canyon': { lat: 36.2, t: 22.6, lapse: 6.0, swing: 11, rain: 358, wind: 215, air: .40, dry: 1, year: [1.1, 1, 1.2, .6, .5, .3, 1.5, 1.7, 1.1, 1, .9, 1] },
    'Canyonlands': { lat: 38.3, t: 20.4, lapse: 5.6, swing: 12.6, rain: 346, wind: 230, air: .42, dry: 1, year: [.9, .8, 1.1, .8, .9, .5, 1.1, 1.3, 1.2, 1.6, .9, .9] },
    'Western Norway': { lat: 62, t: 7, lapse: 6.1, swing: 7, rain: 1500, wind: 245, air: .80, year: [1.2, .9, .9, .6, .6, .7, .9, 1, 1.3, 1.3, 1.3, 1.3] },
    'Southern Patagonia': { lat: -50.5, t: 8, lapse: 6, swing: 4.5, need: 5.4, beech: 1, rain: 2600, wind: 270, air: .80, year: [.7, .9, 1, 1.3, 1.3, 1.1, 1.2, 1, .9, 1, .7, .8] },
    'Manaus, Amazon': { lat: -2.8, t: 27.6, lapse: 5.4, swing: .8, rain: 2276, wind: 80, air: .83, year: [1.5, 1.4, 1.5, 1.6, 1.3, .7, .5, .4, .5, .6, .8, 1.2] },
    'Manu, western Amazon': { lat: -12.6, t: 26.2, lapse: 4.6, swing: 1.3, rain: 2600, wind: 45, air: .83, year: [2.2, 2, 1.7, .8, .4, .2, .2, .2, .4, .8, 1.3, 1.8] },
    'Maui, Hawaii': { lat: 20.8, t: 24.4, lapse: 6.1, swing: 1.8, rain: 1081, wind: 65, lid: 2000, delay: 2500, air: .73, year: [1.7, 1.2, 1.4, 1.1, .7, .5, .6, .6, .6, .8, 1.3, 1.5] },
    'Cyclades, Greece': { lat: 37, t: 18.6, lapse: 6, swing: 7.3, rain: 403, wind: 200, air: .70, year: [2.3, 1.7, 1.5, .6, .3, .1, 0, .1, .2, 1.1, 1.6, 2.5] },
    'Flores, Indonesia': { lat: -8.6, t: 27.9, lapse: 5.6, swing: .7, rain: 1458, wind: 300, air: .77, year: [2.2, 2.1, 1.9, 1.1, .5, .2, .1, .1, .2, .4, 1, 2.2] },
    'Tahiti': { lat: -17.6, t: 26.6, lapse: 5.8, swing: 1.3, rain: 2238, wind: 95, lid: 2200, delay: 2500, air: .78, year: [1.7, 1.3, 1.1, 1, .9, .6, .6, .4, .6, .9, 1.1, 1.8] } };
  const GATHER = 1.6;   // snow on ice: wind and avalanches gather it, so more lies there than falls (and 3 mm a day and degree melt instead of 4)
  const LV = 2500, DELAY = 14e3, KAPPA = 70e3, WET = 300e3, LOSS = .5;   // m: depth of the damp air; way a cloud travels before it rains (930 s at 15 m/s) and again before the rain lands; strength of the rain of mountains; way over which dried air fills up again; share of the rain lost to the air behind
  const hold = T => 6.112 * Math.exp(17.62 * T / (243.12 + T));   // hPa of vapour that air can hold (Magnus)

  /** rain(g, K) -> Float32Array, times the rain of flat ground. Linear theory of Smith and Barstad (2004) made simple: air rising makes cloud, cloud becomes rain on its way, the rain lands further on; going down it dries out */
  function rainMap(g, K) {
    const { width: W, height: H, cell: C, z } = g, out = new Float32Array(W * H), n = Math.min(150, Math.max(W, H)), side = Math.hypot(W, H) * C, dx = side / n, G = new Float32Array(n * n), R = new Float32Array(n * n);
    for (const [turn, part] of [[0, .5], [-35, .25], [35, .25]]) {
      const a = (K.wind + turn + 180) * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a), cx = (W - 1) / 2, cy = (H - 1) / 2;   // the way the air goes; y grows southwards
      for (let l = 0; l < n; l++) for (let s = 0; s < n; s++) { const p = (s - n / 2 + .5) * dx / C, q = (l - n / 2 + .5) * dx / C, x = clamp(cx + ux * p - uy * q, 0, W - 1) | 0, y = clamp(cy + uy * p + ux * q, 0, H - 1) | 0; G[l * n + s] = Math.max(0, z[y * W + x]); }
      // air does not follow the small bumps: about 3 km
      const r = clamp(Math.round(1500 / dx), 0, 20); if (r) for (const st of [1, n]) for (let l = 0; l < n; l++) { const o = st === 1 ? l * n : l, b = new Float32Array(n); let sum = 0; for (let k = -r; k <= r; k++) sum += G[o + clamp(k, 0, n - 1) * st]; for (let k = 0; k < n; k++) { b[k] = sum / (2 * r + 1); sum += G[o + clamp(k + r + 1, 0, n - 1) * st] - G[o + clamp(k - r, 0, n - 1) * st]; } for (let k = 0; k < n; k++) G[o + k * st] = b[k]; }
      const e = Math.exp(-dx / (K.delay || DELAY)), top = K.lid || 1e9; for (let l = 0; l < n; l++) { let cloud = 0, drops = 0, damp = 1, last = Math.min(top, G[l * n]); for (let s = 0; s < n; s++) { const h = Math.min(top, G[l * n + s]), up = (h - last) / LV * damp * Math.exp(-h / LV); last = h; cloud += up; const c = cloud * (1 - e); cloud -= c; drops += c; const d = drops * (1 - e); drops -= d; const rain = d / dx * KAPPA; damp = clamp(damp - LOSS * d + (1 - damp) * dx / WET, .15, 1); R[l * n + s] = Math.max(.12, damp * (1 + rain)) * (G[l * n + s] > top ? Math.max(.25, 1 - (G[l * n + s] - top) / 900) : 1); } }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = (x - cx) * C / dx, Y = (y - cy) * C / dx, s = clamp(X * ux + Y * uy + n / 2 - .5, 0, n - 1.001), l = clamp(-X * uy + Y * ux + n / 2 - .5, 0, n - 1.001), i = s | 0, j = l | 0, u = s - i, v = l - j, k = j * n + i; out[y * W + x] += part * ((R[k] * (1 - u) + R[k + 1] * u) * (1 - v) + (R[k + n] * (1 - u) + R[k + n + 1] * u) * v); }
    }
    return out;
  }

  /** year(K, T, P): one year at a spot of mean temperature T with P mm of rain -> what the plants and the snow feel */
  function year(K, T, P) {
    const south = K.lat < 0 ? 6 : 0, t = [], p = [], day = [], wet = K.year.reduce((a, b) => a + b, 0); for (let m = 0; m < 12; m++) { const s = Math.cos((m + south - 6.4) * Math.PI / 6), dec = .409 * Math.sin(2 * Math.PI * (m * 30.4 + 15 - 80) / 365), ph = K.lat * Math.PI / 180; t.push(T + K.swing * s); p.push(P * K.year[m] / wet); day.push(24 / Math.PI * Math.acos(clamp(-Math.tan(ph) * Math.tan(dec), -1, 1))); }
    // growing season of Paulsen and Koerner (2014): days warmer than 0.9 C, and how warm they are on average; degree days above 5 C
    let n = 0, sum = 0, gdd = 0; for (let d = 0; d < 365; d += 5) { const v = T + K.swing * Math.cos(2 * Math.PI * d / 365); if (v > .9) { n += 5; sum += v * 5; } if (v > 5) gdd += (v - 5) * 5; } const warm = n ? sum / n : -9, season = n;
    // water: Thornthwaite's demand (1948) against rain and melt, with a soil that stores 150 mm
    let I = 0; for (const v of t) if (v > 0) I += Math.pow(v / 5, 1.514); const a = 6.75e-7 * I ** 3 - 7.71e-5 * I * I + .01792 * I + .49239, pet = t.map((v, m) => v <= 0 ? 0 : (v > 26.5 ? -415.85 + 32.24 * v - .43 * v * v : 16 * Math.pow(10 * v / I, a)) * day[m] / 12);
    let snow = 0, soil = 75, aet = 0, dem = 0, white = 0, june = 0, dry = 0, falls = 0, least = 1e9; const start = south ? 3 : 9;   // from October (April in the south)
    for (let k = 0; k < 24; k++) { const m = (start + k) % 12, f = smooth(4, -2, t[m]), sf = p[m] * f, melt = Math.min(snow + sf, 4 * 30.4 * pdd(t[m])), last = k > 11; if (k === 12) snow = Math.min(snow, 1500); const before = snow; snow += sf - melt; const give = p[m] * (1 - f) + melt, e = give >= pet[m] ? pet[m] : Math.min(pet[m], give + soil * (1 - Math.exp(-(pet[m] - give) / 150))); soil = clamp(soil + give - e, 0, 150); if (last) { aet += e; dem += pet[m]; falls += sf; if (p[m] < pet[m] * .5) dry++; if ((before + snow) / 2 > 25) white++; if (m === (south ? 11 : 5)) june = (before + snow) / 2; least = Math.min(least, snow); } }
    let melted = 0; for (const v of t) melted += 4 * 30.4 * pdd(v);
    return { warm, season, gdd, coldest: T - K.swing, water: dem > 0 ? aet / dem : 1, index: P / Math.max(60, dem), pet: dem, white, june, keep: falls * GATHER - melted * .75, falls, dry };
  }
  // degrees above zero on a mean day of a month whose days wander by 4.5 C around the mean (Calov and Greve 2005)
  const pdd = t => { const x = t / (4.5 * Math.SQRT2), q = 1 / (1 + .3275911 * Math.abs(x)), er = 1 - (((((1.061405429 * q - 1.453152027) * q) + 1.421413741) * q - .284496736) * q + .254829592) * q * Math.exp(-x * x); return 4.5 / Math.sqrt(2 * Math.PI) * Math.exp(-x * x) + t / 2 * (1 + (x < 0 ? -er : er)); };

  /** table(K, hi, P): the year for every height and every amount of rain, so a map of a million cells only looks it up. NAMES: what it holds */
  const NAMES = ['warm', 'season', 'gdd', 'coldest', 'water', 'index', 'white', 'june', 'keep', 'dry'];
  function table(K, lo, hi) { const A = 72, B = 22, d = {}, n = NAMES.length; for (const k of NAMES) d[k] = new Float32Array(A * B); const rainOf = b => K.rain * .15 * Math.pow(40, b / (B - 1)); for (let a = 0; a < A; a++) for (let b = 0; b < B; b++) { const y = year(K, K.t - K.lapse * (lo + (hi - lo) * a / (A - 1)) / 1000, rainOf(b)); for (const k of NAMES) d[k][a * B + b] = y[k]; }
    return (h, P, out) => { const u = clamp((h - lo) / (hi - lo) * (A - 1), 0, A - 1.001), v = clamp(Math.log(P / K.rain / .15) / Math.log(40) * (B - 1), 0, B - 1.001), a = u | 0, b = v | 0, e = u - a, f = v - b, k = a * B + b; for (let i = 0; i < n; i++) { const t = d[NAMES[i]]; out[NAMES[i]] = (t[k] * (1 - f) + t[k + 1] * f) * (1 - e) + (t[k + B] * (1 - f) + t[k + B + 1] * f) * e; } return out; }; }
  /** heights where things change in this place, metres, with `wet` times its rain: { trees, snow } the line of the woods and the one of lasting snow */
  function lines(K, wet) { const f = (ok, lo = 0, hi = 9000) => { while (hi - lo > 5) { const m = (lo + hi) / 2; if (ok(year(K, K.t - K.lapse * m / 1000, K.rain * (wet || 1)))) hi = m; else lo = m; } return hi; }; return { trees: f(y => y.warm < (K.need || 6.4) || y.season < 94), snow: f(y => y.keep > 0) }; }
  /** what grows, from the year at a spot. The names are those of biomes.js */
  function belt(y, K) {
    const over = y.season < 94 ? 7 : (K.need || 6.4) - y.warm;   // C too cold for trees: above 0 no wood
    if (y.keep > 0) return 'ice'; if (over > 3.7) return 'rock'; if (over > 2.3) return 'stony'; if (over > 1.2) return 'alp'; if (over > 0) return y.water < .4 ? 'alp' : 'dwarf';
    if (y.coldest > 15.5) return y.water < .33 ? 'steppe' : y.water < .82 || y.dry > (K.swing > 3 ? 2.9 : 4.5) ? 'drytropic' : 'rain'; if (y.coldest > 12 && K.t > 23 && y.dry > 3.4) return 'drytropic'; if (y.coldest > 10 && K.t > 23 && K.swing < 3 && y.water > .72) return 'cloud';
    if (K.dry) return y.index < .42 ? 'desert' : y.index < .80 ? 'juniper' : 'conifer';   // plateaus of the American West: no broad-leaved belt, pines follow the junipers
    if (y.water < .30) return y.coldest > 5 ? 'steppe' : 'desert'; if (y.water < .52) return y.coldest > 2.5 ? (y.index < .55 ? 'steppe' : 'med') : 'steppe'; if (y.water < .84 && y.dry > 2.4 && y.coldest > 4) return 'med'; if (K.beech) return 'broad';
    return y.gdd < 1150 ? 'conifer' : y.gdd < 1750 ? 'mixed' : 'broad'; }
  /** weather(g, K) -> the maps of the climate and a function that reads the year of a cell */
  function weather(g, K) { const N = g.width * g.height; let hi = 1; for (let i = 0; i < N; i++) hi = Math.max(hi, g.z[i]); const wet = rainMap(g, K), look = table(K, 0, hi + 400), rain = new Float32Array(N); for (let i = 0; i < N; i++) rain[i] = K.rain * wet[i];
    const temperature = h => K.t - K.lapse * h / 1000, vapour = (h, w) => K.air * hold(K.t) * Math.exp(-h / LV) * (.75 + .25 * clamp(w, .3, 1.6)), humid = (h, w) => clamp(vapour(h, w) / hold(temperature(h)), .1, 1);
    return { rain, wet, look, temperature, humid, vapour, place: K }; }
  const api = { PLACES, weather, year, lines, belt, rainMap, hold, NAMES }; if (node) module.exports = api; root.TerrainClimate = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
