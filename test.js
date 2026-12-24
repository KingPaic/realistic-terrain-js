'use strict';
const assert = require('assert'), zlib = require('zlib'), T = require('./src/index.js');
// node test.js: every type, small. node test.js 100km (or 1000km) type,type: the big maps, slower
const [, , size, names] = process.argv;
// node test.js people type,type: roads and towns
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
if (size) {
  for (const type of names ? names.split(',') : T.TYPES) {
    const o = { type, seed: 3, size, word: 'ABC' }, a = T.generateTerrain(o), k = size === '100km' ? 100 : 1000; assert.deepStrictEqual(T.generateTerrain(o).heights, a.heights, type + ': same seed, same map');
    assert(a.heights.every(Number.isFinite) && a.maxHeight > 3 * k ** 0.6 && a.maxHeight < 7000 && a.landShare > .01, type + ': sane heights'); assert(Math.abs((a.width - 1) * a.cellSize / 1000 - k) < k * .01, 'right width');
    if (type in { hills: 1, coast: 1, canyon: 1, amazon: 1, mountains: 1, continent: 1 }) assert(Math.max(...a.rivers.map(r => r.points.length)) * a.cellSize / 1000 > k * .2, type + ': long rivers');
    console.log('ok', size, type.padEnd(10), a.maxHeight.toFixed(0) + ' m', a.rivers.length + ' rivers');
  }
  return;
}
for (const type of T.TYPES) {
  const o = { type, seed: 3, size: 'S', word: 'ABC' }, a = T.generateTerrain(o), b = T.generateTerrain(o);
  assert.deepStrictEqual(a.heights, b.heights, type + ': same seed, same map');
  assert(a.heights.every(Number.isFinite) && a.maxHeight > 10 && a.maxHeight <= 650 && a.landShare > 0.1, type + ': sane heights');
  for (const r of a.rivers) for (let k = 1; k < r.points.length; k++) { const p = r.points[k - 1], q = r.points[k]; assert(Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1 && q[2] >= p[2] - 1e-3 | q[2] === 0, type + ': rivers are connected and grow downstream'); }
  assert(a.place && a.colour.length === a.heights.length * 3 && a.plants.every(v => v >= 0 && v <= 1) && a.rock.every(v => v < T.ROCKS.length), type + ': sane ground');
  const g = T.glb(a, 2), v = new DataView(g.buffer); assert(v.getUint32(0, true) === 0x46546c67 && v.getUint32(8, true) === g.length, type + ': valid GLB size');
  assert(T.heightmapPNG(a).length > a.heights.length && T.heightmapPNG(a, zlib.deflateSync).length > 1000 && T.raw16(a, 129).length === 129 * 129 * 2);
  const s = T.generateTerrain({ ...o, steps: true }); assert.deepStrictEqual(s.heights, a.heights, type + ': recording the steps does not change the map'); assert(s.steps.length > 10 && s.steps.every(q => q.label && q.heights.length === q.width * q.height && q.heights.every(Number.isFinite)), type + ': sane steps');
  assert(T.waterPNG(a).length > a.heights.length && T.waterPNG(a, zlib.deflateSync).length > 100, type + ': water map');
  console.log('ok', type.padEnd(10), a.maxHeight.toFixed(0) + ' m', a.rivers.length + ' rivers');
}
const big = T.generateTerrain({ type: 'continent', seed: 5, size: '1000km' });
assert(big.maxHeight > 4000 && big.maxHeight < 6000 && big.width === 1001 && big.cellSize === 1000);
console.log('ok 1000km    ', big.maxHeight.toFixed(0) + ' m', big.rivers.length + ' rivers');
