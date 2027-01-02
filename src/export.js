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
  // RGB pixels. style: 'relief' (coloured, shaded, with rivers), 'grey' (heightmap), 'rivers' (network on grey), 'sheet' (relief above grey)
  // The rivers as they are drawn: smooth lines, each side stream joined to the line of the river it runs into. The viewer, the pictures, the roads
  // and the houses all use these, so nobody builds where water is drawn. width: metres of the whole river bed, gravel and banks included, 0 where the
  // stream is too small to draw; water: metres of the water alone; into: [river, point] it runs into. On flat ground the line winds from side to side
  /** Water that would hang on the side of a hill is left out: a small stream loses its upper part, down to where it lies in a valley, or is not there at all. The great rivers stay, the ground is shaped around them */
  function fits(F, at, C, pool, W) {
    const from = F.map(r => { const P = r.points, N = P.length; if (Math.max(...r.area) >= 90) return 0; let low = 1e9, last = 0, bad = 0, wet = 0, run = 0; for (let i = 0; i < N; i++) { const a = P[Math.max(0, i - 3)], b = P[Math.min(N - 1, i + 3)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d / C, ny = (b[0] - a[0]) / d / C, h = at(P[i][0], P[i][1]); low = Math.min(low, h); if (!r.water[i]) continue; wet++; if (pool && pool[Math.round(P[i][1]) * W + Math.round(P[i][0])] >= 0) continue; let side = 1e9; for (const e of [45, 90, 140]) for (const q of [-1, 1]) { const m = (e + r.water[i] / 2) * q; side = Math.min(side, at(P[i][0] + nx * m, P[i][1] + ny * m)); } if (low - side > 7 || h - low > 9) { bad++; if (++run > 4) last = i + 1; } else run = 0; } return bad > .22 * wet ? N : last < .6 * N ? last : 0; });
    // a stream that ran into a piece that is gone goes too
    for (let any = 1; any;) { any = 0; F.forEach((r, k) => { if (r.into && from[k] < r.points.length && from[r.into[0]] > r.into[1]) { from[k] = r.points.length; any = 1; } }); }
    F.forEach((r, k) => { const e = Math.min(r.points.length, from[k]); for (let i = 0; i < e; i++) r.water[i] = r.width[i] = 0; if (e < r.points.length && e) for (let i = e; i < Math.min(r.points.length, e + 12); i++) r.water[i] *= .3 + .7 * (i - e) / 12; r.gone = e; });
  }
  function riverLines(t) {
    if (t.lines && t.lines.of === t.rivers) return t.lines; const C = t.cellSize, W = t.width, H = t.height, z = t.natural || t.heights, u = C * C / 625, rs = t.rivers || [], owner = new Map(), sub = C < 60 ? 4 : C < 200 ? 3 : 2, step = C / sub, F = [];
    const at = (x, y) => { x = Math.max(0, Math.min(W - 1.001, x)); y = Math.max(0, Math.min(H - 1.001, y)); const i = (y | 0) * W + (x | 0), a = x % 1, b = y % 1; return (z[i] * (1 - a) + z[i + 1] * a) * (1 - b) + (z[i + W] * (1 - a) + z[i + W + 1] * a) * b; }, pool = t.lakeLevel, ease = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
    // the line is smoothed, but it stays at the bottom of its valley: where a wider smoothing would climb the side, a narrower one is used, with a gradual change
    const slow = (v, most) => { for (let i = 1; i < v.length; i++) v[i] = Math.min(v[i], v[i - 1] + most); for (let i = v.length - 2; i >= 0; i--) v[i] = Math.min(v[i], v[i + 1] + most); return v; }, TOL = .7;
    const L = rs.map(r => { const p = r.points, n = p.length, mean = (i, s) => { s = Math.min(s, i, n - 1 - i); let X = 0, Y = 0; for (let j = -s; j <= s; j++) { X += p[i + j][0]; Y += p[i + j][1]; } return [X / (2 * s + 1), Y / (2 * s + 1)]; }; if (C > 60) return p.map((v, i) => mean(i, 4));
      const S = slow(p.map((v, i) => { const h = Math.max(0, z[v[1] * W + v[0]]); for (let s = 4; s > 1; s--) { const q = mean(i, s); if (Math.abs(at(q[0], q[1]) - h) < TOL) return s; } return 1; }), .5); return p.map((v, i) => { const a = Math.floor(S[i]), f = S[i] - a, u = mean(i, a); if (!f) return u; const w = mean(i, a + 1); return [u[0] + (w[0] - u[0]) * f, u[1] + (w[1] - u[1]) * f]; }); });
    // moves the points of a line sideways by off, in cells, only as far as the ground stays level with the bottom of the valley
    const shift = (P, off, hs) => { const N = P.length, side = P.map((q, i) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(N - 1, i + 2)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; }), go = (i, f) => [P[i][0] + side[i][0] * off[i] * f, P[i][1] + side[i][1] * off[i] * f];
      const F = C > 60 ? null : slow(P.map((q, i) => { if (!off[i]) return 1; for (const f of [1, .8, .6, .4, .2]) { const v = go(i, f); if (Math.abs(at(v[0], v[1]) - hs[i]) < TOL) return f; } return 0; }), .12); for (let i = 1; i < N - 1; i++) { const q = go(i, F ? F[i] : 1); if (off[i] && (at(q[0], q[1]) > 0 || hs[i] <= 0)) P[i] = q; } };
    rs.forEach((r, k) => r.points.forEach((p, i) => { if (i < r.points.length - 1) { const q = p[1] * W + p[0]; if (!owner.has(q)) owner.set(q, [k, i]); } }));
    // bed: what floods keep free of plants. water: the flow is the rain on the land upstream, so where two streams meet the flows add up, and the width grows with
    // the square root of the flow (Leopold and Maddock 1953): 1.3 m for 0.1 km2, 4 m for 1, 13 m for 10, 40 m for 100. Every stream starts thin at its spring. Small ones:  some never carry water: a stream is wet from end to end or dry from end to end
    const bedOf = A => Math.max(.42, Math.min(3.6, .95 * Math.pow(A / u, .4))) * .8 * C, waterOf = A => Math.min(bedOf(A) * .8, Math.max(C > 60 ? 6.5 * Math.pow(A, .42) : 4 * Math.sqrt(A), C > 200 ? bedOf(A) * .4 : 0)), done = [];
    // dry streams: small, not fed by a lake, a waterfall or a stream that has water. Their water is DRY metres wide, less than any real one: brook in the viewer knows them by that
    const DRY = .3, arid = rs.map((r, k) => { if (C > 60) return false; const s = Math.sin((t.seed || 0) * 12.9898 + k * 78.233 + r.points[0][0] * 3.7) * 43758.5453; return r.points.every(p => p[2] < 1.5 && !(pool && pool[p[1] * W + p[0]] >= 0)) && !(t.falls || []).some(f => f.river === k) && s - Math.floor(s) < (t.type === 'canyon' ? .65 : t.type === 'amazon' ? 0 : .35); });
    for (let any = 1; any;) { any = 0; rs.forEach((r, k) => { if (arid[k]) return; const e = r.points[r.points.length - 1], o = owner.get(e[1] * W + e[0]); if (o && arid[o[0]]) { arid[o[0]] = false; any = 1; } }); }
    const finish = (k, deep) => {
      if (done[k]) return; done[k] = 1; const p = rs[k].points, l = L[k], n = p.length, e = p[n - 1], o = owner.get(e[1] * W + e[0]); let into = null;
      if (o && o[0] !== k && deep < 200) { finish(o[0], deep + 1); const T = F[o[0]]; if (T) { const j = Math.min(T.points.length - 1, (o[1] + 1) * sub), q = T.points[j], dx = q[0] - l[n - 1][0], dy = q[1] - l[n - 1][1], m = Math.min(n - 1, 8); into = [o[0], j]; for (let j = 0; j <= m; j++) { const f = (1 - j / (m + 1)) ** 1.5; l[n - 1 - j][0] += dx * f; l[n - 1 - j][1] += dy * f; } } }
      // a side stream keeps its own width where it meets the big one
      const join = 1.4 * Math.max(p[Math.max(0, n - 8)][2], p[Math.min(n - 1, 7)][2]), area = p.map((q, i) => Math.min(Math.max(q[2], p[Math.max(0, i - 1)][2]), join)), N = (n - 1) * sub + 1, P = [], A = new Float32Array(N), hs = new Float32Array(N);
      for (let i = 0; i < N; i++) { const a = Math.min(n - 2, i / sub | 0), f = i / sub - a, g = [l[Math.max(0, a - 1)], l[a], l[a + 1], l[Math.min(n - 1, a + 2)]], c = d => .5 * (2 * g[1][d] + (g[2][d] - g[0][d]) * f + (2 * g[0][d] - 5 * g[1][d] + 4 * g[2][d] - g[3][d]) * f * f + (3 * g[1][d] - g[0][d] - 3 * g[2][d] + g[3][d]) * f * f * f); P.push([c(0), c(1)]); A[i] = area[a] + (area[a + 1] - area[a]) * f; hs[i] = Math.max(0, at(P[i][0], P[i][1])); }
      if (n > 6) { // meanders: bends 11 widths long, only where the ground is flat and there is room at the sides
        const off = new Float32Array(N), room = new Float32Array(N), g = 6 * sub; for (let i = 0; i < N; i++) { const a = Math.max(0, i - g), b = Math.min(N - 1, i + g), s = Math.max(0, hs[a] - hs[b]) / ((b - a) * step), q = P[Math.max(0, i - 2)], r = P[Math.min(N - 1, i + 2)], d = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, w = (bedOf(A[i]) * .9 + 8) / C, nx = -(r[1] - q[1]) / d * w, ny = (r[0] - q[0]) / d * w, up = Math.max(at(P[i][0] + nx, P[i][1] + ny), at(P[i][0] - nx, P[i][1] - ny)) - hs[i]; room[i] = (1 - ease(.006, .035, s)) * (1 - ease(.06, .22, up / (w * C))) * (hs[i] > 0 ? 1 : 0); }
        let f1 = k * 2.4, f2 = k * 1.7 + 1, r = 0; for (let i = 0; i < N; i++) { const w = waterOf(A[i]), b = bedOf(A[i]), l1 = Math.max(6 * step, 11 * w), l2 = Math.max(8 * step, 9 * b); f1 += 6.2832 * step / l1 * (1 + .35 * Math.sin(f2 * .7)); f2 += 6.2832 * step / l2; r += (room[i] - r) * .08; const end = Math.min(1, i * step / l1, Math.max(0, (N - 1 - i) * step / l1 - .2)); off[i] = r * end * (Math.min(1.5 * w, .17 * l1) * Math.sin(f1) * (.7 + .3 * Math.sin(f2)) + .55 * b * Math.sin(f2)) / C; }
        { const old = P.slice(); shift(old, off, hs); for (let i = 0; i < N; i++) P[i] = old[i]; } }
      // rivulets wind among boulders and roots also where the valley is steep: bends of every length from 45 to 140 m, held back where a bend would have to climb the side of the valley
      if (n > 6 && C < 60) { const g = (v, q) => { const a = Math.floor(v), u = v - a, r = x => { const s = Math.sin(x * 127.1 + q * 311.7 + k * 74.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }, e = u * u * (3 - 2 * u); return r(a) * (1 - e) + r(a + 1) * e; }, off = new Float32Array(N); for (let i = 0; i < N; i++) { const small = 1 - ease(2, 7, A[i]); if (small <= 0) continue; const a = P[Math.max(0, i - 2)], b = P[Math.min(N - 1, i + 2)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d * 14 / C, ny = (b[0] - a[0]) / d * 14 / C, up = Math.max(at(P[i][0] + nx, P[i][1] + ny), at(P[i][0] - nx, P[i][1] - ny)) - hs[i], l = i * step; off[i] = small * Math.min(1, i / 8, (N - 1 - i) / 8) * Math.min(1, 1.9 / Math.max(.01, up / 14) / 13) * (15 * g(l / 40, 1) + 15 * g(l / 74, 3)) / C; }
        shift(P, off, hs); }
      // on the map of 100 km the smoothed line can climb the side of its valley: it slides back down to the bottom, a little at a time
      if (C > 60 && C < 200 && n > 6) for (let g = 0; g < 10; g++) { const Q = P.map(q => q.slice()); for (let i = 2; i < N - 1; i++) { const a = P[Math.max(0, i - 3)], b = P[Math.min(N - 1, i + 3)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, h0 = at(P[i][0], P[i][1]); if (h0 <= .5) continue; let best = h0 - .4, go = 0; for (const e of [.2, -.2, .45, -.45, .8, -.8]) { const v = at(P[i][0] + nx * e, P[i][1] + ny * e) + .6 * Math.abs(e); if (v < best) { best = v; go = e; } } const free = Math.min(1, (N - 1 - i) / 6); Q[i][0] += nx * go * .6 * free; Q[i][1] += ny * go * .6 * free; }
        for (let i = 1; i < N - 1; i++) { P[i][0] = (Q[i - 1][0] + 2 * Q[i][0] + Q[i + 1][0]) / 4; P[i][1] = (Q[i - 1][1] + 2 * Q[i][1] + Q[i + 1][1]) / 4; } }
      for (const f of t.falls || []) if (f.river === k) { const j = f.point * sub, a = P[Math.max(0, j - 1)], b = P[Math.min(N - 1, j + sub + 1)], c = P[j + (sub >> 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; f.px = c[0]; f.py = c[1]; f.dx = (b[0] - a[0]) / d; f.dy = (b[1] - a[1]) / d; f.at = j + (sub >> 1); f.half = Math.max(.8, Math.hypot(p[f.point + 1][0] - p[f.point][0], p[f.point + 1][1] - p[f.point][1])) * C / 2; f.width = Math.max(1.6, waterOf(A[j])); }
      // the pool under a waterfall lies as low as the lowest ground around it, or its water would hang over one bank
      for (const f of t.falls || []) if (f.river === k && f.low === undefined) { f.pool = Math.max(f.width * .6, Math.min(f.pool || 0, (N - 2 - f.at) * step / 2.6)); f.low = f.foot; for (let s = 3; s < Math.max(f.half + 8, 1.8 * f.pool); s += 3) for (let l = -f.pool; l <= f.pool; l += 2) if (Math.hypot(Math.max(0, s - 1 - f.pool), l) <= f.pool) f.low = Math.min(f.low, at(f.px + (f.dx * s - f.dy * l) / C, f.py + (f.dy * s + f.dx * l) / C) + .5); f.low = Math.max(.5, f.foot - 6, f.low); f.drop += f.foot - f.low; f.foot = f.low; }
      // the pool: a circle that touches the foot of the wall, then the water narrows again to the width of the stream
      const way = [0]; for (let i = 1; i < N; i++) way.push(way[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) * C);
      let out_ = -1; if (pool && pool[p[0][1] * W + p[0][0]] >= 0) { out_ = 0; while (out_ < N - 1 && pool[Math.round(P[out_][1]) * W + Math.round(P[out_][0])] >= 0) out_++; }   // where the river leaves its lake, the lake narrows like a funnel
      const wider = (i, w) => { for (const f of t.falls || []) if (f.river === k && i > f.at) { const s = way[i] - way[f.at], c = 1 + f.pool, h = s < c ? s - 1 : f.pool - (s - c) * .62; if (h * 2 > w) { w = h * 2; f.end = Math.max(f.end || 0, i); } } if (out_ >= 0 && i >= out_ - 6) w *= 1 + 1.3 * (1 - ease(0, 45, Math.max(0, way[i] - way[out_]))); return w; };
      for (const f of t.falls || []) if (f.river === k) { let i = f.at; while (i < N - 1 && way[i] - way[f.at] < 1 + f.pool) i++; f.cx = P[i][0]; f.cy = P[i][1]; }
      const spring = i => .3 + .7 * ease(0, 260, i * step);   // thin where it is born, unless a lake feeds it
      const still = i => pool[Math.round(P[i][1]) * W + Math.round(P[i][0])] >= 0, dry = i => pool && [-6, 0, 6].every(j => still(Math.max(0, Math.min(N - 1, i + j))));   // a lake has no river in it, but the river reaches its water
      F[k] = { points: P, area: Array.from(A), width: Array.from(A, (a, i) => a < .1 * u || dry(i) ? 0 : wider(i, bedOf(a))), water: Array.from(A, (a, i) => a < .1 * u || dry(i) ? 0 : arid[k] ? DRY : C > 60 ? waterOf(a) : wider(i, Math.max(.62, waterOf(a) * (pool && pool[p[0][1] * W + p[0][0]] >= 0 ? 1 : spring(i))))), dry: arid[k], into };
    };
    for (let k = 0; k < rs.length; k++) finish(k, 0); if (C > 60 && C < 200) fits(F, at, C, t.lakeLevel, W); t.lines = F; t.lines.of = t.rivers; return F;
  }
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
      for (const r of riverLines(t)) { const P = r.points.map((q, i) => [q[0], q[1], r.area[i]]); for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * S * 2), rad = Math.max(0.45, Math.min(3.2, 0.85 * Math.pow(b[2] / u, 0.4)) * S / 2); if (o.style === 'relief' && b[2] < (o.minRiver || 0.2 * u)) continue;
        for (let i = 0; i <= n; i++) { const cx = (a[0] + (b[0] - a[0]) * i / n) * S, cy = (a[1] + (b[1] - a[1]) * i / n) * S; for (let y = Math.max(0, Math.ceil(cy - rad)); y <= Math.min(h - 1, cy + rad); y++) for (let x = Math.max(0, Math.ceil(cx - rad)); x <= Math.min(w - 1, cx + rad); x++) if (Math.hypot(x - cx, y - cy) <= rad) d.set(c, (y * w + x) * 3); } } }
    }
    if (t.people && o.style !== 'grey') works(t, o, d, w, h, S);
    return { width: w, height: h, data: d };
  }
  // Roads (bridges light, tunnels dashed) and roofs, drawn over the picture
  function works(t, o, d, w, h, S) {
    const C = t.cellSize, P = t.people, dot = (x, y, r, c) => { for (let b = Math.max(0, Math.ceil(y - r)); b <= Math.min(h - 1, y + r); b++) for (let a = Math.max(0, Math.ceil(x - r)); a <= Math.min(w - 1, x + r); a++) if (Math.hypot(a - x, b - y) <= r) d.set(c, (b * w + a) * 3); };
    const line = (pts, r, c, up) => { let run = 0; for (let k = 1; k < pts.length; k++) { const A = pts[k - 1], B = pts[k], L = Math.hypot(B[0] - A[0], B[1] - A[1]) * S, n = Math.ceil(L * 2) || 1; for (let i = 0; i < n; i++) { run += L / n; if (B[3] === 2 && run % (r * 8) > r * 4) continue; dot((A[0] + (B[0] - A[0]) * i / n) * S, (A[1] + (B[1] - A[1]) * i / n) * S, r, up && B[3] === 1 ? [246, 240, 222] : B[3] === 2 ? [150, 60, 50] : c); } } };
    const INK = { ramp: [[214, 96, 60], .7], motorway: [[214, 96, 60], 1.5], main: [[232, 178, 84], 1.1], local: [[236, 226, 196], .8], lane: [[206, 194, 160], .6] };
    for (const s of P.streets) line(s.points, .5, [196, 188, 168]);
    for (const k of ['lane', 'local', 'main', 'ramp', 'motorway']) for (const r of P.roads) if (r.kind === k) line(r.points, Math.max(.5, INK[k][1] * S / 2), INK[k][0], true);
    for (const b of P.buildings) dot(b.x * S, b.y * S, Math.max(.6, Math.sqrt(b.width * b.depth) / C * S * .55), [150, 62, 48]);
  }
  function imagePNG(img, deflate) { const { width: w, height: h, data } = img, raw = new Uint8Array((w * 3 + 1) * h); for (let y = 0; y < h; y++) raw.set(data.subarray(y * w * 3, (y + 1) * w * 3), y * (w * 3 + 1) + 1); return png(w, h, 8, 2, raw, deflate); }

  // Mesh in metres, Y up, centred on the origin. step: keep one cell every n
  function mesh(t, step) {
    step = Math.max(1, step | 0); const { width: W, height: H, heights: z, cellSize: C } = t, xs = [], ys = []; for (let x = 0; x < W; x += step) xs.push(x); if (xs[xs.length - 1] !== W - 1) xs.push(W - 1); for (let y = 0; y < H; y += step) ys.push(y); if (ys[ys.length - 1] !== H - 1) ys.push(H - 1);
    const w = xs.length, h = ys.length, pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3), col = new Uint8Array(w * h * 4), idx = new Uint32Array((w - 1) * (h - 1) * 6), g = (x, y) => Math.max(0, z[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))]);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, x = xs[i], y = ys[j], q = z[y * W + x]; pos[k * 3] = (x - (W - 1) / 2) * C; pos[k * 3 + 1] = Math.max(0, q); pos[k * 3 + 2] = (y - (H - 1) / 2) * C; const a = -(g(x + 1, y) - g(x - 1, y)) / (2 * C), b = -(g(x, y + 1) - g(x, y - 1)) / (2 * C), n = Math.hypot(a, b, 1); nor[k * 3] = a / n; nor[k * 3 + 1] = 1 / n; nor[k * 3 + 2] = b / n; const o = (y * W + x) * 3, c = q <= 0 ? [44, 92, 136] : t.colour ? [t.colour[o], t.colour[o + 1], t.colour[o + 2]] : colour(t, q); for (let m = 0; m < 3; m++) col[k * 4 + m] = c[m]; col[k * 4 + 3] = 255; }
    for (const r of t.rivers) for (const p of r.points) if (p[2] >= 0.3 * C * C / 625 && p[0] % step === 0 && p[1] % step === 0) { const k = (p[1] / step) * w + p[0] / step; if (k < w * h) col.set([58, 112, 156], k * 4); }
    let n = 0; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; idx[n++] = a; idx[n++] = a + w; idx[n++] = a + 1; idx[n++] = a + 1; idx[n++] = a + w; idx[n++] = a + w + 1; }
    return { positions: pos, normals: nor, colors: col, indices: idx };
  }
  function glb(t, step) {
    const m = mesh(t, step); if (t.people) { const q = (typeof module !== 'undefined' && module.exports ? require('./people.js') : root.TerrainPeople).shapes(t), n = q.positions.length / 4, p = new Float32Array(n * 3), at = m.positions.length / 3; for (let i = 0; i < n; i++) { p[i * 3] = q.positions[i * 4]; p[i * 3 + 1] = q.positions[i * 4 + 1] + q.positions[i * 4 + 3]; p[i * 3 + 2] = q.positions[i * 4 + 2]; }
      const two = (a, b) => { const c = new a.constructor(a.length + b.length); c.set(a); c.set(b, a.length); return c; }; m.positions = two(m.positions, p); m.normals = two(m.normals, q.normals); m.colors = two(m.colors, q.colors.map((v, i) => i % 4 === 3 ? 255 : v)); m.indices = two(m.indices, (t.cellSize > 200 ? q.indices : q.indices.subarray(q.far)).map(i => i + at)); }
    const B = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), bin = join([B(m.positions), B(m.normals), B(m.colors), B(m.indices)]), n = m.positions.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const v = m.positions[i * 3 + j]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; }
    const o1 = m.positions.byteLength, o2 = o1 + m.normals.byteLength, o3 = o2 + m.colors.byteLength;
    const js = JSON.stringify({ asset: { version: '2.0', generator: 'realistic-terrain-js', ...(t.real ? { copyright: t.real.credits } : {}) }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'terrain' }], materials: [{ pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }], buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: o1, target: 34962 }, { buffer: 0, byteOffset: o1, byteLength: o2 - o1, target: 34962 }, { buffer: 0, byteOffset: o2, byteLength: o3 - o2, target: 34962 }, { buffer: 0, byteOffset: o3, byteLength: bin.length - o3, target: 34963 }], accessors: [{ bufferView: 0, componentType: 5126, count: n, type: 'VEC3', min: lo, max: hi }, { bufferView: 1, componentType: 5126, count: n, type: 'VEC3' }, { bufferView: 2, componentType: 5121, normalized: true, count: n, type: 'VEC4' }, { bufferView: 3, componentType: 5125, count: m.indices.length, type: 'SCALAR' }] });
    const j = new TextEncoder().encode(js + ' '.repeat((4 - js.length % 4) % 4)), hd = new Uint8Array(20), v = new DataView(hd.buffer); v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, 28 + j.length + bin.length, true); v.setUint32(12, j.length, true); v.setUint32(16, 0x4e4f534a, true); const h2 = new Uint8Array(8), v2 = new DataView(h2.buffer); v2.setUint32(0, bin.length, true); v2.setUint32(4, 0x004e4942, true); return join([hd, j, h2, bin]);
  }
  const api = { riverLines, PAL, png, heightmapPNG, waterPNG, imagePNG, render, raw16, mesh, glb };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; root.TerrainExport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
