// File writers and the picture renderer. Plain JavaScript, no dependencies; works in browsers and in Node.
(function (root) {
  'use strict';
  const T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function join(parts) { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); n = 0; for (const p of parts) { o.set(p, n); n += p.length; } return o; }
  // raw: scanlines with a filter byte. deflate: optional zlib function (Node); without it the data is stored uncompressed
  function png(w, h, depth, type, raw, deflate) {
    const chunk = (name, d) => { const b = new Uint8Array(12 + d.length), v = new DataView(b.buffer); v.setUint32(0, d.length); for (let i = 0; i < 4; i++) b[4 + i] = name.charCodeAt(i); b.set(d, 8); v.setUint32(8 + d.length, crc(b.subarray(4, 8 + d.length))); return b; };
    const hd = new Uint8Array(13), v = new DataView(hd.buffer); v.setUint32(0, w); v.setUint32(4, h); hd[8] = depth; hd[9] = type; let z;
    if (deflate) z = new Uint8Array(deflate(raw)); else { const p = [new Uint8Array([0x78, 1])]; for (let i = 0; i < raw.length; i += 65535) { const n = Math.min(65535, raw.length - i); p.push(new Uint8Array([i + n >= raw.length ? 1 : 0, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255]), raw.subarray(i, i + n)); } let a = 1, b = 0; for (let i = 0; i < raw.length; i++) { a = (a + raw[i]) % 65521; b = (b + a) % 65521; } p.push(new Uint8Array([b >> 8, b & 255, a >> 8, a & 255])); z = join(p); }
    return join([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', z), chunk('IEND', new Uint8Array(0))]);
  }
  // 16-bit greyscale heightmap: 0 = sea, 65535 = highest point
  function heightmapPNG(t, deflate) {
    const { width: W, height: H, heights: z, maxHeight } = t, raw = new Uint8Array((W * 2 + 1) * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = Math.round(Math.max(0, z[y * W + x]) / maxHeight * 65535), o = y * (W * 2 + 1) + 1 + x * 2; raw[o] = v >> 8; raw[o + 1] = v & 255; }
    return png(W, H, 16, 0, raw, deflate);
  }
  // 8-bit water map, same pixels as the heightmap: 0 = land, 128 = sea, lakes and wide rivers, 255 = river courses, thicker where more water runs
  function waterPNG(t, deflate) {
    const { width: W, height: H, heights: z, cellSize: C } = t, raw = new Uint8Array((W + 1) * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (z[y * W + x] <= 0) raw[y * (W + 1) + 1 + x] = 128;
    for (const r of t.rivers) for (const p of r.points) { if (z[p[1] * W + p[0]] <= 0) continue; const R = Math.min(2.2, 0.3 * Math.pow(p[2] / (C * C / 625), 0.4)), n = Math.floor(R); for (let y = Math.max(0, p[1] - n); y <= Math.min(H - 1, p[1] + n); y++) for (let x = Math.max(0, p[0] - n); x <= Math.min(W - 1, p[0] + n); x++) if (Math.hypot(x - p[0], y - p[1]) <= R && z[y * W + x] > 0) raw[y * (W + 1) + 1 + x] = 255; }
    return png(W, H, 8, 0, raw, deflate);
  }
  function sample(z, W, H, X, Y) { const x = Math.max(0, Math.min(W - 1.001, X)), y = Math.max(0, Math.min(H - 1.001, Y)), i = (y | 0) * W + (x | 0), u = x % 1, v = y % 1; return (z[i] * (1 - u) + z[i + 1] * u) * (1 - v) + (z[i + W] * (1 - u) + z[i + W + 1] * u) * v; }
  // 16-bit little-endian RAW, square, resampled: Unity Terrain "Import Raw" (513, 1025, 2049...), bottom row first
  function raw16(t, size) { const o = new Uint8Array(size * size * 2); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = Math.round(Math.max(0, sample(t.heights, t.width, t.height, x / (size - 1) * (t.width - 1), (1 - y / (size - 1)) * (t.height - 1))) / t.maxHeight * 65535), i = (y * size + x) * 2; o[i] = v & 255; o[i + 1] = v >> 8; } return o; }

  const PAL = { land: [[0, 112, 142, 86], [.12, 134, 150, 92], [.4, 150, 136, 98], [.7, 142, 128, 114], [1, 238, 238, 240]], amazon: [[0, 92, 128, 70], [.12, 62, 108, 54], [1, 86, 124, 62]], canyon: [[0, 150, 140, 92], [.25, 186, 128, 84], [.55, 200, 142, 96], [.8, 214, 172, 124], [1, 232, 206, 164]] };
  const colour = (t, h) => { const st = PAL[t.type] || PAL.land, q = h / t.maxHeight; let k = 1; while (k < st.length - 1 && q > st[k][0]) k++; const a = st[k - 1], b = st[k], w = Math.max(0, Math.min(1, (q - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * w); };
  // rounds the cell-by-cell steps of a river, for drawing only
  const soft = p => p.map((q, k) => { let x = 0, y = 0, n = 0; const m = Math.min(3, k, p.length - 1 - k); for (let j = -m; j <= m; j++) { x += p[k + j][0]; y += p[k + j][1]; n++; } return [x / n, y / n, q[2], q[3]]; });
  // RGB pixels. style: 'relief' (coloured, shaded, with rivers), 'grey' (heightmap), 'rivers' (network on grey), 'sheet' (relief above grey)
  function render(t, o) {
    o = Object.assign({ style: 'relief', scale: 2, rivers: true }, o);
    if (o.style === 'sheet') { const a = render(t, { ...o, style: 'relief' }), b = render(t, { ...o, style: 'grey' }), d = new Uint8Array(a.data.length * 2); d.set(a.data); d.set(b.data, a.data.length); return { width: a.width, height: a.height * 2, data: d }; }
    const { width: W, height: H, heights: z, cellSize: C } = t, S = o.scale, w = W * S, h = H * S, d = new Uint8Array(w * h * 3), ama = t.type === 'amazon', ex = o.exaggeration || (ama ? 5 : 1.25) * (t.stretch || 1), e = 0.75, g = (x, y) => Math.max(0, sample(z, W, H, x, y));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x / S, Y = y / S, q = sample(z, W, H, X, Y), p = (y * w + x) * 3; let c;
      if (o.style !== 'relief') { const v = q <= 0 ? 0 : 25 + 230 * Math.min(1, q / t.maxHeight) * (o.style === 'rivers' ? 0.55 : 1); c = [v, v, v]; }
      else if (q <= 0) c = ama && C < 200 ? [116, 104, 78] : [Math.max(20, 52 + q * .25), Math.max(50, 104 + q * .35), Math.max(90, 146 + q * .35)];
      else { const sx = (g(X + e, Y) - g(X - e, Y)) / (2 * e * C) * ex, sy = (g(X, Y + e) - g(X, Y - e)) / (2 * e * C) * ex, s = .28 + .85 * Math.max(0, Math.min(1, (sx * .5 + sy * .6 + .62) / Math.hypot(sx, sy, 1))); const j = Math.min(H - 1, Math.round(Y)) * W + Math.min(W - 1, Math.round(X)); c = (t.colour && z[j] > 0 ? [t.colour[j * 3], t.colour[j * 3 + 1], t.colour[j * 3 + 2]] : colour(t, q)).map(v => v * s * 1.08); }
      for (let j = 0; j < 3; j++) d[p + j] = Math.max(0, Math.min(255, c[j]));
    }
    if (o.style === 'rivers' || (o.style === 'relief' && o.rivers)) {
      const u = C * C / 625; const c = o.style === 'rivers' ? [70, 170, 255] : ama && C < 200 ? [116, 104, 78] : [58, 112, 156];
      for (const r of t.rivers) { const P = soft(r.points); for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * S * 2), rad = Math.max(0.5, Math.min(2.2, 0.55 * Math.pow(b[2] / u, 0.4)) * S / 2); if (o.style === 'relief' && b[2] < (o.minRiver || 0.8 * u)) continue;
        for (let i = 0; i <= n; i++) { const cx = (a[0] + (b[0] - a[0]) * i / n) * S, cy = (a[1] + (b[1] - a[1]) * i / n) * S; for (let y = Math.max(0, Math.ceil(cy - rad)); y <= Math.min(h - 1, cy + rad); y++) for (let x = Math.max(0, Math.ceil(cx - rad)); x <= Math.min(w - 1, cx + rad); x++) if (Math.hypot(x - cx, y - cy) <= rad) d.set(c, (y * w + x) * 3); } } }
    }
    return { width: w, height: h, data: d };
  }
  function imagePNG(img, deflate) { const { width: w, height: h, data } = img, raw = new Uint8Array((w * 3 + 1) * h); for (let y = 0; y < h; y++) raw.set(data.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1); return png(w, h, 8, 2, raw, deflate); }

  // Mesh in metres, Y up, centred on the origin. step: keep one cell every n
  function mesh(t, step) {
    step = Math.max(1, step | 0); const { width: W, height: H, heights: z, cellSize: C } = t, xs = [], ys = []; for (let x = 0; x < W; x += step) xs.push(x); if (xs[xs.length - 1] !== W - 1) xs.push(W - 1); for (let y = 0; y < H; y += step) ys.push(y); if (ys[ys.length - 1] !== H - 1) ys.push(H - 1);
    const w = xs.length, h = ys.length, pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3), col = new Uint8Array(w * h * 4), idx = new Uint32Array((w - 1) * (h - 1) * 6), g = (x, y) => Math.max(0, z[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))]);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, x = xs[i], y = ys[j], q = z[y * W + x]; pos[k * 3] = (x - (W - 1) / 2) * C; pos[k * 3 + 1] = Math.max(0, q); pos[k * 3 + 2] = (y - (H - 1) / 2) * C; const a = -(g(x + 1, y) - g(x - 1, y)) / (2 * C), b = -(g(x, y + 1) - g(x, y - 1)) / (2 * C), n = Math.hypot(a, b, 1); nor[k * 3] = a / n; nor[k * 3 + 1] = 1 / n; nor[k * 3 + 2] = b / n; const o = (y * W + x) * 3, c = q <= 0 ? [44, 92, 136] : t.colour ? [t.colour[o], t.colour[o + 1], t.colour[o + 2]] : colour(t, q); for (let m = 0; m < 3; m++) col[k * 4 + m] = c[m]; col[k * 4 + 3] = 255; }
    for (const r of t.rivers) for (const p of r.points) if (p[2] >= 0.8 * C * C / 625 && p[0] % step === 0 && p[1] % step === 0) { const k = (p[1] / step) * w + p[0] / step; if (k < w * h) col.set([58, 112, 156], k * 4); }
    let n = 0; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; idx[n++] = a; idx[n++] = a + w; idx[n++] = a + 1; idx[n++] = a + 1; idx[n++] = a + w; idx[n++] = a + w + 1; }
    return { positions: pos, normals: nor, colors: col, indices: idx };
  }
  function glb(t, step) {
    const m = mesh(t, step), B = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), bin = join([B(m.positions), B(m.normals), B(m.colors), B(m.indices)]), n = m.positions.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const v = m.positions[i * 3 + j]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; }
    const o1 = m.positions.byteLength, o2 = o1 + m.normals.byteLength, o3 = o2 + m.colors.byteLength;
    const js = JSON.stringify({ asset: { version: '2.0', generator: 'realistic-terrain-js' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'terrain' }], materials: [{ pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }], buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: o1, target: 34962 }, { buffer: 0, byteOffset: o1, byteLength: o2 - o1, target: 34962 }, { buffer: 0, byteOffset: o2, byteLength: o3 - o2, target: 34962 }, { buffer: 0, byteOffset: o3, byteLength: bin.length - o3, target: 34963 }], accessors: [{ bufferView: 0, componentType: 5126, count: n, type: 'VEC3', min: lo, max: hi }, { bufferView: 1, componentType: 5126, count: n, type: 'VEC3' }, { bufferView: 2, componentType: 5121, normalized: true, count: n, type: 'VEC4' }, { bufferView: 3, componentType: 5125, count: m.indices.length, type: 'SCALAR' }] });
    const j = new TextEncoder().encode(js + ' '.repeat((4 - js.length % 4) % 4)), hd = new Uint8Array(20), v = new DataView(hd.buffer); v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, 28 + j.length + bin.length, true); v.setUint32(12, j.length, true); v.setUint32(16, 0x4e4f534a, true); const h2 = new Uint8Array(8), v2 = new DataView(h2.buffer); v2.setUint32(0, bin.length, true); v2.setUint32(4, 0x004e4942, true); return join([hd, j, h2, bin]);
  }
  const api = { PAL, heightmapPNG, waterPNG, imagePNG, render, raw16, mesh, glb };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.TerrainExport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
