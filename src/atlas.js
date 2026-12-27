// The maps seen from above, for the page: one drawing for all of them. The ground is coloured from the cells of the map; rivers, shores, height
// lines, roads and houses are lines and shapes from the same numbers the 3D view uses, so they stay sharp and in the right place at any zoom.
//   const atlas = TerrainAtlas.create({ T, canvas, key, tip }); atlas.show(t, step, 'relief'); atlas.picture(2400)
(function (root) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hyp = Math.hypot;
  const css = c => `rgb(${c.map(Math.round)})`;
  const SEA = [164, 200, 214], LAKE = [134, 184, 208], PALE = [240, 236, 222], WATER = '#2f7ea6', INK = '#22302f';

  // name, group, what it tells. Everything else comes from the catalogue in data.js
  const OWN = {
    relief: ['Topographic map', 'Ground', 'Height lines, woods, water, roads and towns, like a hiking map'],
    rivers: ['Rivers, lakes and falls', 'Water', 'Every stream with its real course; the line is as wide as the water when you zoom in'],
    graph: ['Roads and buses', 'People', 'Roads by importance, bus lines with their stops, towns by size'],
    economy: ['Who makes what', 'People', 'The land each place lives on, what it is known for, and the busiest trades']
  };
  // addresses made before these maps had one drawing
  const OLD = { grey: 'data:height', temperature: 'data:temperature', rain: 'data:rain', humidity: 'data:humidity', snow: 'data:snow', plants: 'data:vegetation' };
  const ROAD = { motorway: [4.4, '#d2492f', 'Motorway'], main: [3.4, '#ee9a2e', 'Main road'], local: [2.5, '#f6d95c', 'Local road'], lane: [1.5, '#fffdf4', 'Country lane'], ramp: [2.2, '#d2492f', 'Junction'] };
  const GIFT = { ore: ['#7f69b8', 'M', 'metal ore'], quarry: ['#b9b4a6', 'S', 'building stone'], gravel: ['#cbb06c', 'G', 'gravel'], clay: ['#d08354', 'C', 'clay'] };

  /** crossings of the levels with the surface z, as one path in cells: the centre of cell x is at x + 0.5 */
  function levels(z, W, H, list, path) {
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const i = y * W + x, a = z[i], b = z[i + 1], c = z[i + W + 1], d = z[i + W];
      const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
      if (hi <= list[0] || lo > list[list.length - 1]) continue;
      for (const v of list) {
        if (v < lo || v >= hi) continue;
        const q = [], X = x + 0.5, Y = y + 0.5;
        if (a > v !== b > v) q.push(X + (v - a) / (b - a), Y);
        if (b > v !== c > v) q.push(X + 1, Y + (v - b) / (c - b));
        if (c > v !== d > v) q.push(X + (v - d) / (c - d), Y + 1);
        if (d > v !== a > v) q.push(X, Y + (v - a) / (d - a));
        for (let k = 0; k + 3 < q.length; k += 4) { path.moveTo(q[k], q[k + 1]); path.lineTo(q[k + 2], q[k + 3]); }
      }
    }
    return path;
  }

  function create({ T, canvas, key, tip }) {
    const cx = canvas.getContext('2d');
    let t = null, now = null, id = '', base = null, things = null, thingsOf = null, L = null, look = null, pick = -1;
    let k = 1, ox = 0, oy = 0, fitted = true, asked = 0, lakes_ = null;
    const on = { water: true, roads: true, names: true, shade: true };

    const list = m => {
      const o = Object.entries(OWN).filter(([v]) => (v !== 'graph' || m.people) && (v !== 'economy' || m.economy)).map(([v, [name, group, about]]) => ({ id: v, name, group, about }));
      for (const [v, D] of Object.entries(T.LAYERS)) {
        if (D.kind !== 'heatmap' || D.group === 'People' && !m.people || v === 'hardness' && !m.hardness || v === 'zones' && !m.people.zones) continue;
        o.push({ id: 'data:' + v, name: D.name, group: D.group, about: D.about });
      }
      return o;
    };

    // ---- the ground, one picture kept until the map or the choice changes
    const share = v => {
      if (!L.log) return (v - L.lo) / (L.hi - L.lo || 1);
      return v <= L.lo ? 0 : Math.log(v / L.lo) / Math.log(L.hi / L.lo);
    };
    const value = u => (L.log ? L.lo * Math.pow(L.hi / L.lo, u) : L.lo + (L.hi - L.lo) * u);
    function choose(name) {
      L = T.layer(t, name);
      const z = t.heights;
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < L.data.length; i++) if (z[i] > 0) { const v = L.data[i]; if (v < lo) lo = v; if (v > hi) hi = v; }   // the sea has no say in the colours
      if (name === 'height' || name === 'natural') lo = 0;
      if (!(hi > lo)) hi = lo + 1;
      if (L.log) lo = Math.max(lo, hi / 1e5, 1e-6);
      L.lo = lo; L.hi = hi; L.min = lo; L.max = hi;
      look = L.classes ? L.classes.map((c, i) => T.shadeOf(L, i)) : Array.from({ length: 256 }, (_, i) => T.shadeOf(L, Math.max(value(i / 255), lo + 1e-9)));
      if (L.classes) { L.count = new Uint32Array(L.classes.length); L.land = 0; for (let i = 0; i < z.length; i++) if (z[i] > 0 || name === 'water') { L.count[L.data[i]]++; L.land++; } }
    }
    const topo = i => {   // a hiking map: woods green, open land pale, bare rock grey, ice blue, sand yellow
      const b = t.biome ? t.biome[i] : 0, trees = t.trees ? t.trees[i] / 255 : 0;
      let c = b === 1 ? [226, 238, 244] : b === 2 ? [214, 209, 200] : b === 15 ? [248, 232, 184] : [244, 240, 224];
      const g = clamp((trees - 0.12) / 0.5, 0, 1);
      return [0, 1, 2].map(j => c[j] + ([190, 212, 160][j] - c[j]) * g);
    };
    /** how far under the water of the nearest lake every cell is, in metres; below 0 on the shore, so that 0 is the real water line */
    function sink(m) {
      if (m !== t || !t.lakeLevel || !t.lakes || !t.lakes.length) return null;
      const W = m.width, H = m.height, K = t.lakeLevel, z = t.natural || t.heights, o = new Float32Array(W * H).fill(-9);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (K[i] >= 0) { o[i] = clamp(K[i] - z[i], 0.05, 9); continue; }
        for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < W && Y < H && K[Y * W + X] >= 0) o[i] = Math.max(o[i], clamp(K[Y * W + X] - z[i], -9, -0.05)); }
      }
      return o;
    }
    /** light from the north-west on every cell, 1 on flat ground. Data maps get a hint of it only: their colours must match the legend */
    function light(m) {
      const W = m.width, H = m.height, z = m.heights, o = new Float32Array(W * H), k = 1.7 * (t.stretch || 1) / (8 * m.cellSize), strong = L ? 0.22 : 0.75, g = (x, y) => Math.max(0, z[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)]);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const a = g(x - 1, y - 1), b = g(x, y - 1), c = g(x + 1, y - 1), d = g(x - 1, y), e = g(x + 1, y), f = g(x - 1, y + 1), h = g(x, y + 1), i = g(x + 1, y + 1);
        const sx = (c + 2 * e + i - a - 2 * d - f) * k, sy = (f + 2 * h + i - a - 2 * b - c) * k;
        const s = strong * ((sx * 0.5 + sy * 0.6 + 0.62) / hyp(sx, sy, 1) / 0.62 - 1); o[y * W + x] = s > 0 ? 1 + Math.min(s, 0.18) : 1 - 0.5 * (1 - Math.exp(s / 0.5));   // never black, and steeper is always darker
      }
      return o;
    }
    function ground() {
      const m = now, W = m.width, H = m.height, z = m.heights, S = W * H > 5e5 ? 1 : W * H > 2e5 ? 2 : W * H > 9e4 ? 3 : 4, w = W * S, h = H * S;
      base = document.createElement('canvas'); base.width = w; base.height = h;
      const c = base.getContext('2d'), im = c.createImageData(w, h), d = im.data, dark = on.shade ? light(m) : null, deep_ = sink(m);
      const done = m === t, cls = L && L.classes, D = L && L.data, E = id === 'economy' ? t.economy : null, wetMap = L && L.id === 'water', zones = L && L.id === 'zones';
      const own = E && ((X, Y) => E.owner[(Y / E.step | 0) * E.wide + (X / E.step | 0)]);
      const mix = (A, i, u, v) => (A[i] * (1 - u) + A[i + 1] * u) * (1 - v) + (A[i + W] * (1 - u) + A[i + W + 1] * u) * v;
      let paper = null; if (id === 'relief' && done) { paper = [0, 1, 2].map(() => new Float32Array(W * H)); for (let i = 0; i < W * H; i++) { const c = topo(i); for (let j = 0; j < 3; j++) paper[j][i] = c[j]; } }
      for (let py = 0; py < h; py++) {
        const Y = clamp((py + 0.5) / S - 0.5, 0, H - 1), y0 = Math.min(H - 2, Y | 0), v = Y - y0, yn = Math.round(Y);
        for (let px = 0; px < w; px++) {
          const X = clamp((px + 0.5) / S - 0.5, 0, W - 1), x0 = Math.min(W - 2, X | 0), u = X - x0, i = y0 * W + x0, n = yn * W + Math.round(X), p = (py * w + px) * 4;
          const a = z[i], b = z[i + 1], e = z[i + W], f = z[i + W + 1], q = (a * (1 - u) + b * u) * (1 - v) + (e * (1 - u) + f * u) * v;
          let rgb;
          if (q <= 0 && !zones) { const deep = clamp(-q / 60, 0, 1); rgb = [SEA[0] - 34 * deep, SEA[1] - 26 * deep, SEA[2] - 16 * deep]; }
          else {
            if (deep_ && !wetMap && !zones && mix(deep_, i, u, v) > 0) rgb = LAKE;
            else if (cls) rgb = look[D[n]] || PALE;
            else if (D) rgb = look[clamp(Math.round(share(mix(D, i, u, v)) * 255), 0, 255)];
            else if (E) { const r = own(Math.round(X), yn), g = E.colours[E.regions[r].good], far = pick >= 0 && pick !== r ? 0.25 : 0.62; rgb = [0, 1, 2].map(j => PALE[j] + (g[j] - PALE[j]) * far); if (own(Math.min(W - 1, Math.round(X) + 1), yn) !== r || own(Math.round(X), Math.min(H - 1, yn + 1)) !== r) rgb = [116, 104, 88]; }
            else if (id === 'relief' && done) rgb = [mix(paper[0], i, u, v), mix(paper[1], i, u, v), mix(paper[2], i, u, v)];
            else if (id === 'relief') { const s = clamp(q / t.maxHeight, 0, 1); rgb = [236 - 34 * s, 232 - 62 * s, 208 - 78 * s]; }
            else rgb = PALE;
            if (dark) {
              const l = mix(dark, i, u, v);
              rgb = l > 1 ? rgb.map(o => o + (255 - o) * (l - 1) * 1.6) : [rgb[0] * (l * 0.94 + 0.06), rgb[1] * (l * 0.93 + 0.07), rgb[2] * (l * 0.88 + 0.12)];
            }
          }
          d[p] = rgb[0]; d[p + 1] = rgb[1]; d[p + 2] = rgb[2]; d[p + 3] = 255;
        }
      }
      c.putImageData(im, 0, 0); base.S = S;
    }

    // ---- the lines, kept as paths in cells
    function collect() {
      const m = now; if (thingsOf === m) return things; thingsOf = m; things = {};
      const { width: W, height: H, cellSize: C, heights: z } = m, done = m === t;
      const top = t.maxHeight, step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500].find(s => top / s <= 26) || 1000;
      const thin = [], bold = [], sea_ = t.datum || 0; for (let n = Math.floor(sea_ / step) + 1, v = n * step - sea_; v < top; v += step, n++) (n % 5 ? thin : bold).push(v);
      const land = Float32Array.from(z, v => Math.max(0, v));
      things.step = step; things.thin = thin.length ? levels(land, W, H, thin, new Path2D()) : new Path2D(); things.bold = bold.length ? levels(land, W, H, bold, new Path2D()) : new Path2D();
      things.shore = levels(z, W, H, [0], new Path2D());
      if (done && t.lakeLevel) { const s = sink(t); if (s) things.lake = levels(s, W, H, [0], new Path2D()); }
      things.rivers = [];
      if (!done) T.stepRivers(m);
      for (const r of T.riverLines(m)) {
        if (r.dry) continue; const p = r.points; let at = null, had = -99;
        for (let i = 1; i < p.length; i++) {
          const wide = r.water && r.water[i] || 0; if (!wide) { at = null; continue; }
          const size = Math.round(Math.log2(wide) * 2); if (!at || size !== had) { at = { path: new Path2D(), m: wide, area: r.area[i] }; at.path.moveTo(p[i - 1][0] + 0.5, p[i - 1][1] + 0.5); things.rivers.push(at); had = size; }
          at.path.lineTo(p[i][0] + 0.5, p[i][1] + 0.5);
        }
      }
      if (done) {   // summits: higher than everything around
        const R = Math.round(W / 10), peaks = []; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x, v = z[i]; if (v < top * 0.35 || v < z[i - 1] || v < z[i + 1] || v < z[i - W] || v < z[i + W]) continue; peaks.push([x, y, v]); }
        peaks.sort((a, b) => b[2] - a[2]); things.peaks = []; for (const q of peaks) if (things.peaks.length < 24 && !things.peaks.some(o => hyp(o[0] - q[0], o[1] - q[1]) < R)) things.peaks.push(q);
      }
      const P = done && t.people; if (!P) return things;
      things.roads = []; for (const r of P.roads) { let at = null, part = -1; r.points.forEach((p, i) => { const q = p[3] || 0; if (i && (q !== part || !at)) { at = { path: new Path2D(), kind: r.kind, part: q }; const b = r.points[i - 1]; at.path.moveTo(b[0] + 0.5, b[1] + 0.5); things.roads.push(at); part = q; } if (at) at.path.lineTo(p[0] + 0.5, p[1] + 0.5); }); }
      const order = ['lane', 'local', 'ramp', 'main', 'motorway']; things.roads.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
      things.streets = new Path2D(); things.paths = new Path2D(); for (const s of [...(P.streets || []), ...(P.feet || [])]) { const o = s.path ? things.paths : things.streets; s.points.forEach((p, i) => (i ? o.lineTo(p[0] + 0.5, p[1] + 0.5) : o.moveTo(p[0] + 0.5, p[1] + 0.5))); }
      things.homes = new Path2D(); for (const b of P.buildings || []) { const c = Math.cos(b.angle), s = Math.sin(b.angle), w = b.width / 2 / C, d = b.depth / 2 / C, X = b.x + 0.5, Y = b.y + 0.5; [[-w, -d], [w, -d], [w, d], [-w, d]].forEach(([a, e], i) => { const x = X + a * c - e * s, y = Y + a * s + e * c; i ? things.homes.lineTo(x, y) : things.homes.moveTo(x, y); }); things.homes.closePath(); }
      if (P.transit) things.buses = P.transit.lines.map((l, i) => { const path = new Path2D(); l.points.forEach((p, j) => (j ? path.lineTo(p[0] + 0.5, p[1] + 0.5) : path.moveTo(p[0] + 0.5, p[1] + 0.5))); return { path, town: l.kind === 'town', hue: `hsl(${(i * 137.5) % 360} 62% 42%)` }; });
      return things;
    }

    // ---- everything together. k: pixels for a cell; ox, oy: where the corner of the map is
    function paint(c, w, h, k, ox, oy, dpr) {
      const O = collect(), m = now, W = m.width, H = m.height, C = m.cellSize, P = m === t && t.people;
      const relief = id === 'relief', waters = id === 'rivers', graph = id === 'graph', eco = id === 'economy' && m === t, plain = !!L, grow = clamp(Math.sqrt(k / 2.4), 0.8, 2.6);
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#dfe5e1'; c.fillRect(0, 0, w, h);
      c.imageSmoothingEnabled = !(L && L.classes) && k / base.S < 14; c.drawImage(base, ox, oy, W * k, H * k);
      c.save(); c.beginPath(); c.rect(ox, oy, W * k, H * k); c.clip(); c.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr); c.lineCap = c.lineJoin = 'round';
      const line = (path, px, colour, dash) => { c.setLineDash(dash ? dash.map(v => v / k) : []); c.lineWidth = px / k; c.strokeStyle = colour; c.stroke(path); };
      if (relief) { line(O.thin, 0.6, k > 1.5 ? '#a9683c70' : '#a9683c48'); line(O.bold, 1.1, '#9c5a30a0'); }
      if (!(L && (L.id === 'zones' || L.id === 'water'))) line(O.shore, 1.1, '#4d8399');
      if (on.water && !(L && L.id === 'water')) {
        const least = waters ? 1.1 : relief ? 0.8 : 0.6, faint = plain ? '#2f7ea6b0' : WATER;
        for (const r of O.rivers) { const px = Math.max(least * (0.6 + 0.55 * Math.min(3, Math.pow(r.area * 625 / C / C, 0.3))) * Math.min(1.4, grow), r.m / C * k); line(r.path, px, faint); }
        if (O.lake) line(O.lake, 1.1, '#2f7ea6');
      }
      if (P && on.roads && !waters && !eco) {
        const soft = plain ? 0.75 : 1; c.globalAlpha = soft;
        if (k > 3.2) { line(O.paths, Math.max(0.8, 2.6 / C * k), '#a99c80', k > 6 ? null : [3, 2]); line(O.streets, Math.max(1.2, 6 / C * k) + 1.4, '#8d8674'); line(O.streets, Math.max(1.2, 6 / C * k), '#fffdf6'); }
        else if (!plain && k > 1.4) line(O.streets, 0.9, '#b9ae97');
        if (k > 1.6 && !plain || k > 5) { c.fillStyle = k > 6 ? '#6c5148' : '#7d6257'; c.fill(O.homes); }
        const big = graph ? 1.25 : 1, px = r => Math.max(ROAD[r.kind][0] * big * grow * (plain ? 0.6 : 1), { motorway: 25, main: 10.5, local: 8, ramp: 7, lane: 5 }[r.kind] / C * k);
        for (const r of O.roads) line(r.path, px(r) + 1.6, r.part === 2 ? '#8a8172' : '#4b4438', r.part === 2 ? [4, 5] : null);
        for (const r of O.roads) if (r.part !== 2) line(r.path, px(r), ROAD[r.kind][1]);
        if (graph && O.buses) O.buses.forEach((b, i) => { c.save(); c.translate(((i % 5) - 2) * 1.5 / k, ((i % 3) - 1) * 1.5 / k); line(b.path, 1.8 * grow, b.hue, b.town ? null : [7, 4]); c.restore(); });
        c.globalAlpha = 1;
      }
      c.setLineDash([]); c.restore(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const at = (x, y) => [ox + (x + 0.5) * k, oy + (y + 0.5) * k], boxes = [], free = b => !boxes.some(u => u[0] < b[2] && u[2] > b[0] && u[1] < b[3] && u[3] > b[1]), font = (s, wgt = 600) => { c.font = `${wgt} ${s}px system-ui,sans-serif`; };
      const text = (s, x, y, colour = INK) => { c.lineWidth = 3.6; c.lineJoin = 'round'; c.strokeStyle = '#fffdf4e0'; c.strokeText(s, x, y); c.fillStyle = colour; c.fillText(s, x, y); };
      const dot = (x, y, r, fill, edge = INK) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = 1.3; c.strokeStyle = edge; c.stroke(); };
      if (graph && P && P.transit && k > 1.2) for (const s of P.transit.stops) { const [x, y] = at(s.x, s.y); dot(x, y, 2 + Math.min(2, k / 6), '#fff'); }
      if (eco) {
        const E = t.economy, most = {}; for (const e of E.flows) most[e.good] = Math.max(most[e.good] || 0, e.people); c.lineCap = 'round';
        const flows = pick < 0 ? [...E.flows].sort((a, b) => b.people / most[b.good] - a.people / most[a.good]).slice(0, 24) : E.flows.filter(e => e.from === pick || e.to === pick);
        for (const e of flows) { const [ax, ay] = at(P.places[e.from].x, P.places[e.from].y), [bx, by] = at(P.places[e.to].x, P.places[e.to].y), g = 0.1 + 0.035 * (E.goods.indexOf(e.good) % 5), X = bx - ax, Y = by - ay; for (const [more, colour] of [[2, '#fffdf4d0'], [0, css(E.colours[e.good].map(v => v * 0.86))]]) { c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(ax + X / 2 - Y * g, ay + Y / 2 + X * g, bx, by); c.lineWidth = 1.2 + 3.4 * Math.sqrt(e.people / most[e.good]) + more; c.strokeStyle = colour; c.stroke(); } }
        c.textAlign = 'center'; for (const e of E.deposits) { const [x, y] = at(e.x, e.y); dot(x, y, 7.5, GIFT[e.kind][0]); font(10, 700); c.fillStyle = '#fff'; c.fillText(GIFT[e.kind][1], x, y + 3.6); } c.textAlign = 'left';
      }
      if (waters && on.names) { font(11); for (const f of (m === t && t.falls || []).slice().sort((a, b) => b.drop - a.drop).slice(0, k > 4 ? 400 : 14)) { const [x, y] = at(f.px === undefined ? f.x : f.px, f.py === undefined ? f.y : f.py), s = `${Math.round(f.drop)} m`, b = [x - 5, y - 9, x + 12 + c.measureText(s).width, y + 6]; if (!free(b)) continue; boxes.push(b); c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x - 4, y - 4); c.lineTo(x + 4, y - 4); c.fillStyle = '#1d5f84'; c.fill(); text(s, x + 7, y + 4, '#1d5f84'); } }
      if (P && on.names) {
        const big = P.places[0] ? P.places[0].people : 1;
        P.places.forEach((p, i) => { const [x, y] = at(p.x, p.y); if (x < 0 || y < 0 || x > w || y > h) return; const share_ = Math.sqrt(p.people / big), r = plain ? 2.6 : 3 + 4 * share_, size = Math.round(11 + 6 * share_), said = eco && t.economy.regions[i] ? t.economy.regions[i].name : ''; font(size); const wide = c.measureText(p.name).width; let sub = 0; if (said) { font(11, 500); sub = c.measureText(said).width; } const W_ = Math.max(wide, sub), right = x + r + 5 + W_ > w, X = right ? x - r - 5 - W_ : x + r + 5, b = [X, y - size * 0.8, X + W_, y + size * 0.5 + (said ? 12 : 0)]; dot(x, y, r, eco && pick === i ? '#f6d95c' : '#fff'); if (!free(b)) return; boxes.push(b); font(size); text(p.name, X, y + size * 0.35); if (said) { font(11, 500); text(said, X, y + size * 0.35 + 13, '#57503f'); } });
      }
      if (relief && O.peaks && on.names) { font(11); for (const [x0, y0, v] of O.peaks) { const [x, y] = at(x0, y0), s = String(Math.round(v + (t.datum || 0))), b = [x - 5, y - 10, x + 8 + c.measureText(s).width, y + 6]; if (x < 0 || y < 0 || x > w || y > h || !free(b)) continue; boxes.push(b); c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 4.5, y + 3); c.lineTo(x - 4.5, y + 3); c.closePath(); c.fillStyle = '#6b3f22'; c.fill(); text(s, x + 7, y + 4, '#6b3f22'); } }
      // the ruler
      const metres = C / k, want = 130 * metres, p10 = Math.pow(10, Math.floor(Math.log10(want))), long = [5, 2, 1].map(v => v * p10).find(v => v <= want), px = long / metres, X = w - px - 22, Y = h - 20;
      c.fillStyle = '#fffdf4d8'; c.beginPath(); c.roundRect(X - 12, Y - 24, px + 24, 34, 8); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X, Y - 5); c.lineTo(X, Y); c.lineTo(X + px, Y); c.lineTo(X + px, Y - 5); c.stroke(); font(12); c.fillStyle = INK; c.textAlign = 'center'; c.fillText(long >= 1000 ? long / 1000 + ' km' : long + ' m', X + px / 2, Y - 8); c.textAlign = 'left';
      if (L && (L.id === 'rain' || L.id === 'humidity')) { c.save(); c.translate(X + px - 24, Y - 66); c.fillStyle = '#fffdf4d8'; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fill(); c.fillStyle = INK; font(11); c.textAlign = 'center'; c.fillText('wind', 0, 25); c.textAlign = 'left'; c.translate(0, -5); c.rotate((t.climate.wind + 180) * Math.PI / 180); c.beginPath(); c.moveTo(0, -17); c.lineTo(6, -3); c.lineTo(2, -3); c.lineTo(2, 14); c.lineTo(-2, 14); c.lineTo(-2, -3); c.lineTo(-6, -3); c.fill(); c.restore(); }
    }

    // ---- the legend, in words the page can select and read aloud
    const el = (tag, o, ...kids) => { const e = Object.assign(document.createElement(tag), o || {}); e.append(...kids); return e; };
    const number = v => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en') : String(+v.toFixed(Math.abs(v) < 1 ? 2 : 1)));
    const swatch = (colour, name, more, kind) => { const i = el('i'); i.style.background = colour; if (kind) i.className = kind; return el('li', {}, i, el('span', { textContent: name }), el('small', { textContent: more || '' })); };
    function legend() {
      const D = L ? T.LAYERS[L.id] : null, [name, , about] = D ? [D.name, 0, D.about] : OWN[id], o = [el('h2', { textContent: name }), el('p', { textContent: about })], rows = el('ul');
      if (L && !L.classes) { const bar = el('div', { className: 'bar' }), stops = Array.from({ length: 13 }, (_, i) => css(look[Math.round(i / 12 * 255)])); bar.style.background = `linear-gradient(90deg,${stops})`; const mid = value(0.5); o.push(bar, el('div', { className: 'ticks' }, ...[L.lo, mid, L.hi].map(v => el('span', { textContent: number(v) + (v === L.hi && L.unit ? ' ' + L.unit : '') })))); }
      else if (L) { const used = [...L.count.keys()].filter(i => L.count[i]).sort((a, b) => L.count[b] - L.count[a]); for (const i of used) { const s = L.count[i] / L.land * 100; rows.append(swatch(css(look[i]), L.classes[i], s < 0.1 ? 'under 0.1%' : s.toFixed(s < 10 ? 1 : 0) + '%')); } }
      else if (id === 'relief') { rows.append(swatch('#a9683c', `Height line, every ${collect().step} m`, '', 'line')); if (now === t) { rows.append(swatch('rgb(190,212,160)', 'Woods'), swatch('rgb(214,209,200)', 'Bare rock')); if (t.people) for (const n of ['motorway', 'main', 'local']) if (t.people.roads.some(r => r.kind === n)) rows.append(swatch(ROAD[n][1], ROAD[n][2], '', 'line')); } }
      else if (id === 'rivers') { const F = now === t && t.falls || [], K = now === t && t.lakes || []; rows.append(swatch(WATER, 'Rivers and streams', String(now.rivers ? now.rivers.length : 0), 'line'), swatch(css(LAKE), 'Lakes and ponds', String(K.length)), swatch('#1d5f84', 'Waterfalls, with their height', String(F.length))); }
      else if (id === 'graph') { const S = t.people.summary.kinds; for (const n of ['motorway', 'main', 'local', 'lane']) if (S[n]) rows.append(swatch(ROAD[n][1], ROAD[n][2], number(S[n].km) + ' km', 'line')); rows.append(swatch('#8a8172', 'Tunnel', '', 'dash')); if (t.people.transit) rows.append(swatch('#3a8f6a', 'Bus in town, a colour each', '', 'line'), swatch('#3a8f6a', 'Bus between towns', '', 'dash'), swatch('#fff', 'Bus stop', String(t.people.transit.stops.length), 'dot')); }
      else if (id === 'economy') { const E = t.economy; for (const g of E.goods) rows.append(swatch(css(E.colours[g]), E.labels[g], E.enough[g] >= 0.995 ? 'enough' : Math.round(E.enough[g] * 100) + '%')); for (const g of new Set(E.deposits.map(d => d.kind))) rows.append(swatch(GIFT[g][0], GIFT[g][2], GIFT[g][1], 'dot')); }
      if (rows.children.length) o.push(rows);
      const box = el('div', { className: 'marks' }), tick = (n, label) => { const i = el('input', { type: 'checkbox', checked: on[n] }); i.onchange = () => { on[n] = i.checked; if (n === 'shade') ground(); draw(); }; box.append(el('label', { className: 'row' }, i, ' ' + label)); };
      if (!(L && L.id === 'water')) tick('water', 'Rivers'); if (now === t && t.people && id !== 'rivers' && id !== 'economy') tick('roads', 'Roads'); if (now === t) tick('names', 'Names'); tick('shade', 'Relief');
      o.push(box); key.replaceChildren(...o);
    }

    // ---- moving about
    const size = () => { const r = canvas.getBoundingClientRect(); return [Math.max(1, r.width), Math.max(1, r.height)]; };
    const least = () => { const [w, h] = size(); return Math.min(w / now.width, h / now.height); };
    function fit() { const [w, h] = size(); k = least() * 0.97; ox = (w - now.width * k) / 2; oy = (h - now.height * k) / 2; fitted = true; }
    function keep() { const [w, h] = size(), a = now.width * k, b = now.height * k; ox = a < w ? (w - a) / 2 : clamp(ox, w - a, 0); oy = b < h ? (h - b) / 2 : clamp(oy, h - b, 0); }
    function draw() { if (!asked) asked = requestAnimationFrame(() => { asked = 0; if (!t || canvas.hidden) return; const dpr = Math.min(2, devicePixelRatio || 1), [w, h] = size(); if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); if (fitted) fit(); else keep(); } paint(cx, w, h, k, ox, oy, dpr); }); }
    function zoom(f, x, y) { const [w, h] = size(); if (x === undefined) { x = w / 2; y = h / 2; } const a = least() * 0.97, n = clamp(k * f, a, Math.max(a * 1.01, 60 * now.cellSize / 25)); ox = x - (x - ox) * n / k; oy = y - (y - oy) * n / k; k = n; fitted = n <= a * 1.001; keep(); draw(); }
    canvas.addEventListener('wheel', e => { if (!t) return; e.preventDefault(); const r = canvas.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0014), e.clientX - r.left, e.clientY - r.top); tip.hidden = true; }, { passive: false });
    const fingers = new Map(); canvas.addEventListener('pointerdown', e => { fingers.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); });
    const up = e => { fingers.delete(e.pointerId); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointermove', e => {
      if (!t) return; const o = fingers.get(e.pointerId), r = canvas.getBoundingClientRect(); if (!o) return tell(e.clientX - r.left, e.clientY - r.top); tip.hidden = true;
      if (fingers.size === 2) { const q = [...fingers.entries()].find(v => v[0] !== e.pointerId)[1]; zoom(Math.max(1, hyp(e.clientX - q[0], e.clientY - q[1])) / Math.max(1, hyp(o[0] - q[0], o[1] - q[1])), (e.clientX + q[0]) / 2 - r.left, (e.clientY + q[1]) / 2 - r.top); }
      ox += (e.clientX - o[0]) / fingers.size; oy += (e.clientY - o[1]) / fingers.size; fingers.set(e.pointerId, [e.clientX, e.clientY]); keep(); draw();
    });
    canvas.addEventListener('dblclick', e => { const r = canvas.getBoundingClientRect(); if (t) zoom(2, e.clientX - r.left, e.clientY - r.top); });
    canvas.addEventListener('pointerleave', () => { tip.hidden = true; if (pick >= 0) { pick = -1; if (id === 'economy' && t) { ground(); draw(); } } });
    canvas.addEventListener('keydown', e => { if (!t) return; const m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (m) { ox += m[0]; oy += m[1]; keep(); draw(); } else if (e.key === '+' || e.key === '=') zoom(1.4); else if (e.key === '-') zoom(1 / 1.4); else if (e.key === '0') { fit(); draw(); } else return; e.preventDefault(); });
    addEventListener('resize', () => draw());

    /** the numbers of one cell, the same the 3D view and the files have */
    function read(x, y) {
      const i = y * t.width + x, z = now.heights[i], C = t.cellSize, out = [], c = t.climate; if (now !== t) return [z > 0 ? `${number(z + (t.datum || 0))} m` : 'Sea'];
      if (id === 'economy') { const E = t.economy, r = E.owner[(y / E.step | 0) * E.wide + (x / E.step | 0)], q = E.regions[r], p = t.people.places[r], names = l => (l.length ? l.map(g => E.labels[g].toLowerCase()).join(', ') : 'nothing'); if (r !== pick) { pick = r; ground(); draw(); } const d = E.deposits.find(d => hyp(d.x - x, d.y - y) * k < 9); if (d) out.push(GIFT[d.kind][2][0].toUpperCase() + GIFT[d.kind][2].slice(1)); out.push(`${p.name}, ${p.people.toLocaleString('en')} people: ${q.name}`, `Why: ${q.why}`, `Sells: ${names(q.sells)}`, `Buys: ${names(q.buys)}`); return out; }
      if (L) { const v = L.data[i]; out.push(z <= 0 && !L.classes ? 'Sea' : L.classes ? L.classes[v] : `${L.name}: ${number(v)} ${L.unit}`); }
      if (t.lakeLevel && t.lakeLevel[i] >= 0) out.push(`Lake, level ${number(t.lakeLevel[i] + (t.datum || 0))} m, ${number(Math.max(0, t.lakeLevel[i] - z))} m deep`); else if (!(L && L.id === 'height') && (z > 0 || !L)) out.push(z > 0 ? `Height ${number(z + (t.datum || 0))} m` : 'Sea');
      if (L && T.LAYERS[L.id].group === 'Climate' && z > 0 && !t.real) out.push(`Like ${(Math.round((c.low + c.scale * z) / 10) * 10).toLocaleString('en')} m in ${t.place}`);
      if (id === 'rivers' && z > 0) { let b = null, m = 3; for (const r of T.riverLines(t)) for (let j = 0; j < r.points.length; j++) { const q = hyp(r.points[j][0] - x, r.points[j][1] - y); if (q < m && r.water && r.water[j]) { m = q; b = [r, j]; } } if (b) out.unshift(`River ${number(b[0].water[b[1]])} m wide${t.real ? '' : `, drains ${number(b[0].area[b[1]])} km²`}`); }
      if (t.people) { let b = null, m = 1e9; for (const p of t.people.places) { const q = hyp(p.x - x, p.y - y) * C - p.radius; if (q < m) { m = q; b = p; } } if (b && m <= 0) out.push(`In ${b.name}, ${b.people.toLocaleString('en')} people`); }
      out.push(`${(x * C / 1000).toFixed(C < 60 ? 2 : 1)} km east, ${(y * C / 1000).toFixed(C < 60 ? 2 : 1)} km south`); return out;
    }
    function tell(px, py) {
      const x = Math.floor((px - ox) / k), y = Math.floor((py - oy) / k); if (x < 0 || y < 0 || x >= now.width || y >= now.height) { tip.hidden = true; return; }
      const [first, ...rest] = read(x, y); tip.replaceChildren(el('b', { textContent: first }), ...rest.map(s => el('span', { textContent: s }))); tip.hidden = false; const [w, h] = size(), r = tip.getBoundingClientRect(); tip.style.transform = `translate(${Math.round(px + 18 + r.width > w ? px - r.width - 14 : px + 18)}px,${Math.round(clamp(py + 16, 6, h - r.height - 6))}px)`;
    }

    return {
      list, read: (x, y) => read(x, y),
      name: v => (OLD[v] || v),
      show(map, step, view) { if (!map) return;   // nothing made yet
        const n = OLD[view] || view, fresh = map !== t || step !== now || n !== id; const moved = !now || step.width !== now.width || map !== t; t = map; now = step; id = n; pick = -1; tip.hidden = true;
        if (now !== t && id !== 'relief' && id !== 'rivers') now = t;   // only these two exist before the map is finished
        if (fresh) { L = null; if (id.startsWith('data:')) choose(id.slice(5)); ground(); } if (moved) { canvas.width = 1; fitted = true; } legend(); draw();
      },
      fit() { fit(); draw(); }, zoom: (f, x, y) => zoom(f, x, y),
      /** the whole map as a picture, width in pixels */
      picture(width) { const c = document.createElement('canvas'), k = width / now.width; c.width = width; c.height = Math.round(now.height * k); paint(c.getContext('2d'), c.width, c.height, k, 0, 0, 1); return c; }
    };
  }
  root.TerrainAtlas = { create, levels, OLD };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.TerrainAtlas;
})(typeof globalThis !== 'undefined' ? globalThis : this);
