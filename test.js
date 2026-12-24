'use strict';
const assert = require('assert'), zlib = require('zlib'), T = require('./src/index.js');
// node test.js: every type, small. node test.js 100km (or 1000km) type,type: the big maps, slower
const [, , size, names] = process.argv;
// node test.js people type,type: roads and towns. Others: rivers, details, high, network
if (size === 'people') {
  for (const type of names ? names.split(',') : T.TYPES) for (const sz of ['S', 'M']) {
    const o = { type, seed: 4, size: sz, word: 'ABC' }, plain = T.generateTerrain(o), a = T.generateTerrain({ ...o, people: true }), b = T.generateTerrain({ ...o, people: true }), P = a.people, W = a.width;
    assert(!plain.people, type + ': off unless asked for'); assert.deepStrictEqual(a.natural, plain.heights, type + ': the ground before the works is the same map'); assert.deepStrictEqual([b.heights, b.people], [a.heights, P], type + ': same seed, same roads');
    assert(a.heights.every(Number.isFinite) && P.roads.every(r => r.length > 0 && r.points.every(p => p.every(Number.isFinite))), type + ': finite'); let wet = 0, dry = 0, moved = 0; const under = (x, y) => { const X = Math.min(W - 2, x | 0), Y = Math.min(a.height - 2, y | 0), u = x - X, v = y - Y, z = a.natural, i = Y * W + X; return (z[i] * (1 - u) + z[i + 1] * u) * (1 - v) + (z[i + W] * (1 - u) + z[i + W + 1] * u) * v; };
    for (const r of P.roads) for (const p of r.points) { const [x, y] = p; assert(x >= 0 && y >= 0 && x <= W - 1 && y <= a.height - 1, type + ': roads stay on the map'); if (!p[3]) under(x, y) < -.1 ? wet++ : dry++; } assert(wet <= dry * .005, type + ': no road on the sea without a bridge ' + wet);
    for (const r of P.roads) { const lim = { motorway: .065, main: .13, local: .30, lane: .32, ramp: .12 }[r.kind], p = r.points; for (let i = 0; i + 8 < p.length; i += 8) { let L = 0; for (let k = i; k < i + 8; k++) L += Math.hypot(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]) * a.cellSize; if (Math.abs(p[i + 8][2] - p[i][2]) > lim * L + 3) moved++; } } assert(moved <= P.roads.reduce((n, r) => n + r.points.length / 8, 0) * .02 + 1, type + ': too steep in ' + moved);
    for (const q of P.buildings) assert(a.natural[Math.round(q.y) * W + Math.round(q.x)] > 0, type + ': houses on dry land');
    // against the rivers as they are drawn: no house or drive in the water; and nobody joins a motorway on the level
    const seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * u - p[0], a[1] + dy * u - p[1]) * a_; }, a_ = a.cellSize, dots = [...P.buildings.map(b => [b.x, b.y]), ...P.streets.flatMap(s => s.points)]; let inWater = 0; for (const r of T.riverLines(a)) for (let i = 1; i < r.points.length; i++) if (r.width[i]) { const [q, z] = [r.points[i - 1], r.points[i]]; for (const d of dots) if (Math.abs(d[0] - z[0]) < 4 && Math.abs(d[1] - z[1]) < 4 && seg(d, q, z) < r.width[i] / 2) inWater++; } assert.strictEqual(inWater, 0, type + ': houses and streets out of the rivers');
    for (const w of P.roads) if (w.kind === 'motorway') for (const r of P.roads) if (r.kind !== 'motorway' && r.kind !== 'ramp') for (const e of [r.points[0], r.points[r.points.length - 1]]) assert(!w.points.some(q => q[3] !== 2 && Math.hypot(q[0] - e[0], q[1] - e[1]) * a_ < 12 && Math.abs(q[2] - e[2]) < 4), type + ': motorways are joined at an interchange only');
    if (sz === 'S') { const c = T.generateTerrain({ ...o, people: true, density: 5 }).people; assert(c.places.length >= P.places.length, type + ': more places when crowded'); }
    const m = T.shapes(a); assert(m.positions.every(Number.isFinite) && m.indices.every(i => i < m.positions.length / 4), type + ': sane 3D'); const g = T.glb(a, 1); assert(new DataView(g.buffer).getUint32(8, true) === g.length); T.render(a, { scale: 1 });
    console.log('ok people', type.padEnd(10), sz, P.places.length + ' places', P.buildings.length + ' houses', Object.entries(P.summary.kinds).map(([k, q]) => k + ' ' + q.km.toFixed(0) + ' km').join(', '));
  }
  return;
}
if (size === 'rivers') {   // node test.js rivers: the rivers as the viewer draws them
  const R = require('./src/rivers.js');
  for (const type of ['mountains', 'hills', 'canyon']) { const t = T.generateTerrain({ type, seed: 4, size: 'S' }), L = T.riverLines(t), f = R.field(t, L, 4); let up = 0, down = 0, wetOk = 0, n = 0;
    for (const r of L) { const w = r.water.filter(v => v > 0); if (w.length > 40) { up += w[0]; down += w[w.length - 1]; } r.points.forEach((p, i) => { if (!r.water[i] || i % 7) return; const q = f.near(p[0], p[1]); if (!q) return; n++; if (q[0] < 0) wetOk++; }); assert(r.points.every(p => p.every(Number.isFinite)) && r.water.every((v, i) => v <= r.width[i]), type + ': the water stays in its bed'); }
    assert(down > up * 1.5, type + ': narrow at the source, wide at the mouth'); assert(wetOk > n * .97, type + ': no gaps along a river ' + wetOk + ' of ' + n); console.log('ok rivers', type, 'mean width at the source', (up / L.length).toFixed(1), 'at the mouth', (down / L.length).toFixed(1)); }
  return;
}
if (size === 'details') {   // node test.js details: what is seen only from near, and roads that stay low inside towns
  const D = require('./src/details.js');
  for (const [type, seed] of [['hills', 3], ['coast', 3], ['mountains', 4]]) { const t = T.generateTerrain({ type, seed, size: 'M', people: true }), C = t.cellSize, P = t.people, h = (x, y) => t.heights[Math.round(y / C) * t.width + Math.round(x / C)] || 0, d = D.near(t, h, T.ROADS), n = Math.ceil(t.width * C / d.SIZE); let points = 0, most = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const m = d.cell(i, j); if (!m) continue; points += m.walls.length; most = Math.max(most, m.walls.length); assert(m.positions.every(Number.isFinite) && m.normals.every(Number.isFinite) && m.indices.every(v => v < m.walls.length), type + ': a broken mesh'); }
    let high = 0; for (const r of P.roads) for (const q of r.points) if (q[3] === 1 && q[2] - h(q[0] * C, q[1] * C) > 40 && P.places.some(p => Math.hypot(p.x - q[0], p.y - q[1]) * C < p.radius * .7)) high++;
    assert(points > 50000 && most < 80000, type + ': details ' + points + ' ' + most); assert(!high, type + ': a road more than 40 m above a town'); { const bad = P.places.filter(p => P.roads.some(r => r.kind !== 'motorway' && r.kind !== 'ramp' && r.points.some(q => q[3] === 2 && Math.hypot(q[0] - p.x, q[1] - p.y) * C < 50))).length; assert(!bad, type + ': a tunnel opens in the middle of a town'); } console.log('ok details', type, 'points', points, 'in one square at most', most); }
  return;
}
if (size === 'high') {   // node test.js high: walls, scree, ice and streams of melt water on the high mountains, and nothing changed below them
  for (const [type, seed] of [['mountains', 4], ['mountains', 3], ['fjords', 4], ['hills', 3]]) { const o = { type, seed, size: 'S' }, a = T.generateTerrain(o), n = T.generateTerrain({ ...o, crags: false }), K = a.crags, W = a.width; if (type === 'hills') { assert(!K, 'no high mountains on the hills'); assert.deepStrictEqual(a.heights, n.heights); continue; }
    let wall = 0, scree = 0, ice = 0, low = 0, same = 0; const share = { wall: 0, wood: 0 }; for (let i = 0; i < a.heights.length; i++) { const h = n.heights[i]; if (h <= 0) { assert(a.heights[i] <= 0, type + ': the coast does not move'); continue; } if (K.wall[i] > 128) { wall++; if (a.trees[i] > 60) share.wood++; } if (K.scree[i] > 128) scree++; if (K.ice[i] > 128) ice++; if (h < K.from * .5) { low++; if (Math.abs(a.heights[i] - h) < .01) same++; } }
    assert(same > low * .995, type + ': the low land keeps its shape ' + same + ' of ' + low); assert(wall > 100 && scree > 30 && ice > 0, type + ': walls, scree, ice ' + [wall, scree, ice]); assert(share.wood < wall * .02, type + ': no woods on the walls');
    { let broken = 0, stone = 0; const z = a.heights; for (let y = 3; y < a.height - 3; y++) for (let x = 3; x < W - 3; x++) { const i = y * W + x; if (K.ice[i] > 40 || K.scree[i] > 100 || Math.abs(z[i] - n.heights[i]) < 8) continue; let m = 0; for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const j = i + b * W + c; m += Math.max(...[1, W, W + 1, W - 1].map(q => Math.abs(z[j + q] + z[j - q] - 2 * z[j]))) / 50; } if (m / 9 > .2) { broken++; if (K.wall[i] > 110) stone++; } } assert(stone > .85 * broken, type + ': broken ground without rock ' + [stone, broken]); }
    { const z = a.heights, f = z.map((v, i) => v <= 0 || i % W === 0 || i % W === W - 1 || i < W || i >= z.length - W ? v : 1e9); for (let g = 0, n = 1; n && g < 300; g++) { n = 0; for (let k = 0; k < z.length; k++) { const i = g & 1 ? z.length - 1 - k : k; if (f[i] <= z[i]) continue; const m = Math.max(z[i], Math.min(...[-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1].map(d => f[i + d]))); if (m < f[i] - .01) { f[i] = m; n++; } } } let pit = 0; for (let i = 0; i < z.length; i++) if (K.ice[i] > 60 && f[i] - z[i] > 3) pit++; assert(pit < 10, type + ': pits under the ice ' + pit); }
    let on = 0; for (const r of a.rivers) for (const p of r.points) { const i = p[1] * W + p[0]; if (K.ice[i] > 60 || K.wall[i] > 200 && a.heights[i] > K.from) on++; } assert(!on && a.rivers.length > 2, type + ': no stream on the ice or among the walls ' + [on, a.rivers.length]); console.log('ok high', type, seed, 'walls', wall, 'scree', scree, 'ice', ice, 'streams', a.rivers.length); }
  return;
}
if (size === 'network') {   // node test.js network: from every town to every other along the graph, and gardens that do not cross
  const N = T.NETWORK, D = require('./src/details.js');
  for (const [type, seed] of [['hills', 3], ['mountains', 4], ['coast', 3], ['islands', 4]]) { const F = [], t = T.generateTerrain({ type, seed, size: 'M', people: true }), g = T.graph(t), P = t.people.places, C = t.cellSize, inn = P.filter(p => p.node !== undefined); assert(g.edges.every(e => e.km >= 0 && Number.isFinite(e.minutes) && g.nodes[e.a] && g.nodes[e.b]), type + ': sane graph'); const land = new Int32Array(t.heights.length).fill(-1), sea = t.natural; let isle = 0; for (let i = 0; i < land.length; i++) if (land[i] < 0 && sea[i] > 0) { const todo = [i]; land[i] = isle; while (todo.length) { const k = todo.pop(), x = k % t.width; for (const j of [x ? k - 1 : -1, x < t.width - 1 ? k + 1 : -1, k - t.width, k + t.width]) if (j >= 0 && j < land.length && land[j] < 0 && sea[j] > 0) { land[j] = isle; todo.push(j); } } isle++; } const isleOf = p => land[Math.round(p.y) * t.width + Math.round(p.x)];
    for (const p of P) assert(p.node !== undefined || !P.some(q => q !== p && isleOf(q) === isleOf(p)), type + ': ' + p.name + ' is off the network but not alone on its island');
    let ways = 0, cut = 0; for (const p of inn) for (const q of inn) if (p !== q) { const w = N.route(g, p.node, q.node); if (!w) { cut++; continue; } ways++; assert(w.km * 1000 > Math.hypot(p.x - q.x, p.y - q.y) * C * .8 - 600, type + ': no shortcuts through the air'); } assert(type === 'islands' || cut <= ways * .1, type + ': towns without a road between them ' + cut);
    const names = new Set(P.map(p => p.name)); assert(names.size === P.length, type + ': every town has its own name');
    const h = (x, y) => t.heights[Math.round(y / C) * t.width + Math.round(x / C)] || 0, d = D.near(t, h, T.ROADS, undefined, { fences: F }), n = Math.ceil(t.width * C / d.SIZE); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d.cell(i, j);
    const hit = (a, b) => { const ax = q => [[Math.cos(q[4]), Math.sin(q[4])], [-Math.sin(q[4]), Math.cos(q[4])]], half = (q, u) => { const [e, f] = ax(q); return Math.abs(e[0] * u[0] + e[1] * u[1]) * q[2] / 2 + Math.abs(f[0] * u[0] + f[1] * u[1]) * q[3] / 2; }; return [...ax(a), ...ax(b)].every(u => Math.abs((a[0] - b[0]) * u[0] + (a[1] - b[1]) * u[1]) < half(a, u) + half(b, u) - .02); }, grid = new Map(), put = q => { const k = Math.floor(q[0] / 30) * 9999 + Math.floor(q[1] / 30), a = grid.get(k); a ? a.push(q) : grid.set(k, [q]); };
    F.forEach(put); for (const b of t.people.buildings) put([b.x * C, b.y * C, b.width, b.depth, b.angle, b]); let crossed = 0, road = 0; for (const f of F) { const I = Math.floor(f[0] / 30), J = Math.floor(f[1] / 30); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of grid.get((I + a) * 9999 + J + b) || []) if (q[5] !== f[5] && hit(f, q)) crossed++; for (const s of [-.5, 0, .5]) { const r = d.road(f[0] + Math.cos(f[4]) * f[2] * s, f[1] + Math.sin(f[4]) * f[2] * s); if (r[0] < 0 && !(r[1] && r[1][2].o.path)) { road++; break; } } }
    assert(!crossed && !road, type + ': fences across fences or houses ' + crossed + ', on a road ' + road); console.log('ok network', type, 'nodes', g.nodes.length, 'ways', ways, 'apart', cut, 'pieces of fence', F.length); }
  return;
}
if (size && size !== 'small') {
  for (const type of names ? names.split(',') : T.TYPES) {
    const o = { type, seed: 3, size, word: 'ABC' }, a = T.generateTerrain(o), k = size === '100km' ? 100 : 1000; assert.deepStrictEqual(T.generateTerrain(o).heights, a.heights, type + ': same seed, same map');
    assert(a.heights.every(Number.isFinite) && a.maxHeight > 3 * k ** 0.6 && a.maxHeight < 7000 && a.landShare > .01, type + ': sane heights'); assert(Math.abs((a.width - 1) * a.cellSize / 1000 - k) < k * .01, 'right width');
    if (type in { hills: 1, coast: 1, canyon: 1, amazon: 1, mountains: 1, continent: 1 }) assert(Math.max(...a.rivers.map(r => r.points.length)) * a.cellSize / 1000 > k * .2, type + ': long rivers');
    console.log('ok', size, type.padEnd(10), a.maxHeight.toFixed(0) + ' m', a.rivers.length + ' rivers');
  }
  return;
}
for (const type of names ? names.split(',') : T.TYPES) {
  const o = { type, seed: 3, size: 'S', word: 'ABC' }, a = T.generateTerrain(o), b = T.generateTerrain(o);
  assert.deepStrictEqual(a.heights, b.heights, type + ': same seed, same map');
  assert(a.heights.every(Number.isFinite) && a.maxHeight > 10 && a.maxHeight <= (a.crags ? 900 : 650) && a.landShare > 0.1, type + ': sane heights');
  for (const r of a.rivers) for (let k = 1; k < r.points.length; k++) { const p = r.points[k - 1], q = r.points[k]; assert(Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1 && q[2] >= p[2] - 1e-3 | q[2] === 0, type + ': rivers are connected and grow downstream'); }
  assert(a.place && a.colour.length === a.heights.length * 3 && a.plants.every(v => v >= 0 && v <= 1) && a.rock.every(v => v < T.ROCKS.length), type + ': sane ground');
  const g = T.glb(a, 2), v = new DataView(g.buffer); assert(v.getUint32(0, true) === 0x46546c67 && v.getUint32(8, true) === g.length, type + ': valid GLB size');
  assert(T.heightmapPNG(a).length > a.heights.length && T.heightmapPNG(a, zlib.deflateSync).length > 1000 && T.raw16(a, 129).length === 129 * 129 * 2);
  const s = T.generateTerrain({ ...o, steps: true }); assert.deepStrictEqual(s.heights, a.heights, type + ': recording the steps does not change the map'); assert(s.steps.length > 10 && s.steps.every(q => q.label && q.heights.length === q.width * q.height && q.heights.every(Number.isFinite)), type + ': sane steps');
  assert(T.waterPNG(a).length > a.heights.length && T.waterPNG(a, zlib.deflateSync).length > 100, type + ': water map');
  console.log('ok', type.padEnd(10), a.maxHeight.toFixed(0) + ' m', a.rivers.length + ' rivers');
}
if (names) return;
const big = T.generateTerrain({ type: 'continent', seed: 5, size: '1000km' });
assert(big.maxHeight > 4000 && big.maxHeight < 6000 && big.width === 1001 && big.cellSize === 1000);
console.log('ok 1000km    ', big.maxHeight.toFixed(0) + ' m', big.rivers.length + ' rivers');
