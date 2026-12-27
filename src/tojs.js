// A finished map as one JavaScript file that needs nothing else: heights, every heatmap, rivers, roads, towns, houses, and a ready 3D mesh.
//   toJS(t) -> text of the file. How to use the file is written at its top.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, data = node ? require('./data.js') : root.TerrainData;

  function base64(bytes) {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
    let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  const bytesOf = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  // kinds stay whole numbers; everything else in 65536 steps between its lowest and highest value; the drained land spans too much for that and stays as it is
  function squeeze(L) {
    const head = { name: L.name, unit: L.unit, about: L.about };
    if (L.classes) return { ...head, classes: L.classes, as: 'kind', bytes: base64(Uint8Array.from(L.data)) };
    if (L.log) return { ...head, as: 'float', bytes: base64(bytesOf(Float32Array.from(L.data))) };
    const step = (L.max - L.min) / 65535 || 1, o = new Uint16Array(L.data.length); for (let i = 0; i < o.length; i++) o[i] = Math.round((L.data[i] - L.min) / step);
    return { ...head, as: 'steps', low: L.min, step, bytes: base64(bytesOf(o)) };
  }

  // This function is written into the file as it is: it may use nothing from outside
  function open(D, root) {
    const W = D.width, H = D.height, C = D.cellSize, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ready = {};
    const bytes = s => (typeof Buffer !== 'undefined' ? new Uint8Array(Buffer.from(s, 'base64')) : Uint8Array.from(atob(s), c => c.charCodeAt(0)));
    const unpack = m => { const b = bytes(m.bytes); if (m.as === 'kind') return b; if (m.as === 'float') return new Float32Array(b.buffer, b.byteOffset, W * H); const q = new Uint16Array(b.buffer, b.byteOffset, W * H), o = new Float32Array(W * H); for (let i = 0; i < o.length; i++) o[i] = m.low + q[i] * m.step; return o; };
    const map = { type: D.type, seed: D.seed, width: W, height: H, cellSize: C, metres: [(W - 1) * C, (H - 1) * C], recipe: D.recipe, layers: {}, ...D.graphs };
    for (const k in D.maps) { const { bytes: _, as, low, step, ...about } = D.maps[k]; map.layers[k] = Object.defineProperty(about, 'data', { enumerable: true, get: () => ready[k] || (ready[k] = unpack(D.maps[k])) }); }
    Object.defineProperty(map, 'heights', { enumerable: true, get: () => map.layers.height.data });
    /** value of a layer at a point, in metres from the top left corner; between the cells it is blended, kinds are taken from the nearest cell */
    map.at = (x, y, layer) => { const L = map.layers[layer || 'height'], d = L.data, X = clamp(x / C, 0, W - 1), Y = clamp(y / C, 0, H - 1); if (L.classes) return L.classes[d[Math.round(Y) * W + Math.round(X)]]; const a = Math.min(W - 2, X | 0), b = Math.min(H - 2, Y | 0), u = X - a, v = Y - b, i = b * W + a; return (d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + W] * (1 - u) + d[i + W + 1] * u) * v; };
    /** from map metres to the place in the mesh: Y up, the middle of the map in the origin, the sea at 0 */
    map.place = (x, y, z) => [x - map.metres[0] / 2, z === undefined ? Math.max(0, map.at(x, y)) : z, y - map.metres[1] / 2];
    /** triangles for any 3D library. every: keep one cell every n */
    map.mesh = every => {
      const n = Math.max(1, every | 0), w = Math.floor((W - 1) / n) + 1, h = Math.floor((H - 1) / n) + 1, z = map.heights, c = bytes(D.colours), g = (x, y) => Math.max(0, z[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)]);
      const positions = new Float32Array(w * h * 3), normals = new Float32Array(w * h * 3), colors = new Float32Array(w * h * 3), indices = new Uint32Array((w - 1) * (h - 1) * 6); let k = 0;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i * n, y = j * n, o = (j * w + i) * 3, q = y * W + x, a = (g(x - 1, y) - g(x + 1, y)) / 2 / C, b = (g(x, y - 1) - g(x, y + 1)) / 2 / C, l = Math.hypot(a, b, 1); positions.set([(x - (W - 1) / 2) * C, g(x, y), (y - (H - 1) / 2) * C], o); normals.set([a / l, 1 / l, b / l], o); for (let m = 0; m < 3; m++) colors[o + m] = c[q * 3 + m] / 255; }
      for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; indices.set([a, a + w, a + 1, a + 1, a + w, a + w + 1], k); k += 6; }
      return { positions, normals, colors, indices };
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = map; else root.TerrainMap = map;
  }

  function toJS(t) {
    const L = data.LAYERS, maps = {}, graphs = {}, there = k => (L[k].group !== 'People' || t.people) && (k !== 'zones' || t.people.zones) && (k !== 'hardness' || t.hardness) && (k !== 'resources' || t.economy);
    for (const k in L) if (there(k)) { if (L[k].kind === 'heatmap') maps[k] = squeeze(data.layer(t, k)); else if (L[k].kind === 'graph') { const { nodes, edges, units } = data.layer(t, k); graphs[k] = { nodes, edges, units }; } }
    const colour = new Uint8Array(t.width * t.height * 3); for (let i = 0; i < t.width * t.height; i++) { const c = t.heights[i] <= 0 ? [44, 92, 136] : t.lakeLevel && t.lakeLevel[i] >= 0 ? [58, 112, 156] : t.colour ? t.colour.subarray(i * 3, i * 3 + 3) : [120, 140, 90]; colour.set(c, i * 3); }
    const km = v => +((v - 1) * t.cellSize / 1000).toFixed(1), D = { type: t.type, seed: t.seed, width: t.width, height: t.height, cellSize: t.cellSize, ...(t.real ? { place: { name: t.real.name, lat: t.real.lat, lon: t.real.lon }, credits: t.real.credits } : {}), recipe: t.real ? null : t.asked ? { ...t.asked, people: !!t.people, economy: !!t.economy } : null, maps, graphs, colours: base64(colour) }, code = D.recipe ? `generateTerrain(${JSON.stringify(D.recipe)})` : '';
    return `${t.real ? `// ${String(t.real.name).replace(/\s+/g, ' ')}, ${t.real.lat.toFixed(5)}, ${t.real.lon.toFixed(5)}. ${t.real.credits}\n// If you share this file keep these credits: the parts taken from OpenStreetMap stay under the ODbL.\n` : ''}// ${t.type}, seed ${t.seed}: ${km(t.width)} x ${km(t.height)} km, one point every ${+t.cellSize.toFixed(1)} m. Made with realistic-terrain-js (MIT).
//
//   In a page:   <script src="this-file.js"></script>   then use  TerrainMap
//   In Node:     const TerrainMap = require('./this-file.js')
//
//   TerrainMap.heights                     Float32Array, metres, sea at 0 or below, row after row from the top left corner
//   TerrainMap.at(x, y)                    height at a point, x and y in metres from that corner; at(x, y, 'vegetation') for any other layer
//   TerrainMap.layers                      ${Object.keys(maps).join(', ')}: each { name, unit, classes, data }
//   ${Object.keys(graphs).map(k => 'TerrainMap.' + k).join(', ')}
//                                          each { nodes, edges, units }, in metres
//   TerrainMap.mesh(2)                     { positions, normals, colors, indices }: Y up, centred. 2: one cell every two
//   TerrainMap.place(x, y)                 a point of the map in the same space as the mesh
//
//   three.js:  const m = TerrainMap.mesh(1), g = new THREE.BufferGeometry();
//              g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
//              g.setAttribute('color', new THREE.BufferAttribute(m.colors, 3)); g.setIndex(new THREE.BufferAttribute(m.indices, 1));
//              scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true })));
${code ? '//\n//   The same map made again by the generator: ' + code + '\n' : ''}(${open.toString()})(${JSON.stringify(D)}, typeof globalThis !== 'undefined' ? globalThis : this);\n`;
  }
  if (node) module.exports = { toJS }; root.TerrainToJS = { toJS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
