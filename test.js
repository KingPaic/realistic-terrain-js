'use strict';
const assert = require('assert'), zlib = require('zlib'), T = require('./src/index.js');
for (const type of T.TYPES) {
  const o = { type, seed: 3, size: 'S', word: 'ABC' }, a = T.generateTerrain(o), b = T.generateTerrain(o);
  assert.deepStrictEqual(a.heights, b.heights, type + ': same seed, same map');
  assert(a.heights.every(Number.isFinite) && a.maxHeight > 10 && a.maxHeight <= 650 && a.landShare > 0.1, type + ': sane heights');
  for (const r of a.rivers) for (let k = 1; k < r.points.length; k++) { const p = r.points[k - 1], q = r.points[k]; assert(Math.abs(p[0] - q[0]) <= 1 && Math.abs(p[1] - q[1]) <= 1 && q[2] >= p[2] - 1e-3 | q[2] === 0, type + ': rivers are connected and grow downstream'); }
  const g = T.glb(a, 2), v = new DataView(g.buffer); assert(v.getUint32(0, true) === 0x46546c67 && v.getUint32(8, true) === g.length, type + ': valid GLB size');
  assert(T.heightmapPNG(a).length > a.heights.length && T.heightmapPNG(a, zlib.deflateSync).length > 1000 && T.raw16(a, 129).length === 129 * 129 * 2);
  const s = T.generateTerrain({ ...o, steps: true }); assert.deepStrictEqual(s.heights, a.heights, type + ': recording the steps does not change the map'); assert(s.steps.length > 10 && s.steps.every(q => q.label && q.heights.length === q.width * q.height && q.heights.every(Number.isFinite)), type + ': sane steps');
  assert(T.waterPNG(a).length > a.heights.length && T.waterPNG(a, zlib.deflateSync).length > 100, type + ': water map');
  console.log('ok', type.padEnd(10), a.maxHeight.toFixed(0) + ' m', a.rivers.length + ' rivers');
}
const big = T.generateTerrain({ type: 'continent', seed: 5, size: '1000km' });
assert(big.maxHeight > 4000 && big.maxHeight < 6000 && big.width === 1001 && big.cellSize === 1000); assert.throws(() => T.generateTerrain({ type: 'canyon', size: '1000km' }), /1000km/);
console.log('ok 1000km    ', big.maxHeight.toFixed(0) + ' m', big.rivers.length + ' rivers');
