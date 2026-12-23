'use strict';
const assert = require('assert'), zlib = require('zlib'), T = require('./src/index.js');
// node test.js: every type, small. node test.js 100km (or 1000km) type,type: the big maps, slower
const [, , size, names] = process.argv;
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
