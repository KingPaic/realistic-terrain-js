// Landforms made one by one from what is measured in real places: canyon, hills, coast, islands, fjords, and the 100 km and 1000 km regions.
// They use the tools of core.js (grid, flow, erosion, landslides) and return heights from 0 to 1, like createRelief.
(function (root) {
  'use strict';
  const core = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.createRelief;
  const { rng, noise, clamp, lerp, smooth, makeGrid, jitterMesh, flow, erode, landslides, smoothTerrain, distance, cradle, carve, resample, strata, keepRock, crop, cropSea, freeCourse, beaches, cleanup, record, DX, DY, R2 } = core.kit;
  // part of the seed of each region: do not change, or every big map changes
  const CODE = { mountains: 5, hills: 7, coast: 5, fjords: 6, canyon: 6, amazon: 9, islands: 10, atoll: 6 };

  // Canyon: an almost untouched plateau cut by one large river. Each side stream climbs at the slope its water allows until

  // it reaches the plateau; from every floor the wall rises layer by layer
  function plateauCanyon(seed, W, H, cell) {
    const r = rng(seed * 131 + 9), nA = noise(seed + 21), nB = noise(seed + 22), nK = noise(seed + 23),
      w = Math.round(W * 1.3), h = Math.round(H * 1.3), G = makeGrid(w, h, cell), N = G.N, LX = (w - 1) * cell,
      LY = (h - 1) * cell;
    const Hp = 430 + 90 * r(), bend = r() < 0.5 ? 1.7 : 0.85, riverWidth = 70 + 70 * r(), flip = r() < 0.5,
      a0 = (r() - 0.5) * 0.7, P0 = new Float32Array(N), dF = new Float32Array(N),
      T = new Float32Array(N).fill(1e9);
    const metres = i => [(i % w) * cell - LX / 2, ((i / w) | 0) * cell - LY / 2], cel = (x, y) => {
      const X = Math.round((x + LX / 2) / cell), Y = Math.round((y + LY / 2) / cell);
      return X < 0 || Y < 0 || X >= w || Y >= h ? -1 : Y * w + X;
    };
    const yy = LX * 0.5 * Math.tan(a0) * 0.8,
      river = freeCourse(r, nA, nB, [-LX * 0.5, clamp(-yy, -LY * 0.36, LY * 0.36)], [LX * 0.5, clamp(yy, -LY * 0.36, LY * 0.36)], bend, 1500 + 1300 * r(), 20);
    if (flip) river.forEach(p => { p[0] = -p[0]; });
    const courses = [[river, riverWidth, 3, 0]];
    const nf = r() < 0.6 ? 1 : 0;
    for (let k = 0; k < nf; k++) {
      const j = Math.floor(river.length * (0.35 + r() * 0.35)), q = river[j], up = q[1] > 0 ? -1 : 1;
      let trib = freeCourse(r, nB, nA, [q[0] + (r() - 0.5) * LX * 0.3, up * LY * 0.5], q, bend * 0.8, 1300 + 700 * r(), 20),
        here = j;
      // stops where it meets the river
      for (let a = 0; a < trib.length; a++) {
        const b = river.findIndex(m => Math.hypot(m[0] - trib[a][0], m[1] - trib[a][1]) < riverWidth * 1.3);
        if (b >= 0) { trib = trib.slice(0, a + 1).concat([river[b]]); here = b; break; }
      }
      courses.push([trib.reverse(), riverWidth * 0.7, 3 + here * 0.02, 1]);
    }
    for (const [p, l, q0, reversed] of courses) p.forEach((q, k) => {
      const i = cel(q[0], q[1]);
      if (i >= 0) T[i] = Math.min(T[i], q0 + k * (reversed ? 0.09 : 0.02));
    });
    const src = Uint8Array.from(T, v => v < 1e8 ? 1 : 0), d0 = distance(src, w, h, cell);
    dF.set(d0);
    const tx = (r() - 0.5) * 0.16, ty = (r() - 0.5) * 0.16;
    for (let i = 0; i < N; i++) {
      const [x, y] = metres(i), n = nA(x / 5200 + 5, y / 5200, 3), level_ = nB(x / 1900, y / 1900 + 4, 4);
      let v = 0.76 + tx * x / LX * 2 + ty * y / LY * 2 + 0.13 * n;
      v += 0.04 * smooth(0.02, 0.14, level_) + 0.07 * smooth(0.36, 0.44, level_) + 0.03 * nK(x / 700, y / 700, 3);
      P0[i] = Hp * v;
      G.base[i] = src[i];
      G.z[i] = src[i] ? 0 : P0[i] - Hp * 0.34 * Math.exp(-dF[i] / 1500) + 5 * nK(x / 160, y / 160, 2);
    }
    record('plateau', G, P0);
    jitterMesh(G, seed + 3, 0.95);
    const U = new Float32Array(N), K = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const [x, y] = metres(i);
      K[i] = 0.02 * Math.exp(0.9 * nK(x / 2100 + 7, y / 2100, 3));
    }
    keepRock(G, K);
    for (let s = 0; s < 9; s++) erode(G, 1.1, U, K, 0, 0);
    flow(G);
    record('route', G, G.z.map((v, i) => src[i] ? T[i] : v + 8));
    // the plateau itself is only slightly cut
    for (let i = 0; i < N; i++) P0[i] = Math.min(P0[i], G.base[i] ? 1e9 : lerp(P0[i], G.z[i], 0.16));
    const Z = new Float32Array(N), channel = new Uint8Array(N), { ord, dir, acc } = G, a1 = cell * cell;
    for (let j = 0; j < N; j++) {
      const i = ord[j], q = dir[i];
      if (src[i]) { Z[i] = T[i]; channel[i] = 1; continue; }
      Z[i] = P0[i];
      if (q < 0 || !channel[q]) continue;
      const A = acc[i] * a1;
      if (A < 3e4) continue;
      const [x, y] = metres(i), power = Math.exp(1.5 * nK(x / 3000, y / 3000 + 9, 2)),
        S = Math.min(1.1, 62 * power * Math.pow(A, -0.45)), v = Z[q] + S * cell * G.len[i];
      if (v < P0[i] - 4) { Z[i] = v; channel[i] = 1; }
    }
    // flat floor of the large river
    for (const [p, l] of courses) for (let k = 0; k < p.length; k++) {
      const X = Math.round((p[k][0] + LX / 2) / cell), Y = Math.round((p[k][1] + LY / 2) / cell), i0 = cel(p[k][0], p[k][1]);
      if (i0 < 0) continue;
      const R = Math.ceil(l * 1.5 / cell), m = l * (1 + 0.35 * nB(k / 60, l, 2));
      for (let y = Math.max(0, Y - R); y <= Math.min(h - 1, Y + R); y++) for (let x = Math.max(0, X - R); x <= Math.min(w - 1, X + R); x++) {
        const d = Math.hypot(x - X, y - Y) * cell, i = y * w + x;
        if (d <= m) Z[i] = Math.min(Z[i], T[i0] + d * 0.05);
      }
    }
    record('channels', G, Z, channel);
    // rock layers
    const step = 0.5, nT = 1500, grade = new Float32Array(nT);
    let q = 0;
    while (q < nT) for (const [s, g] of [[22 + r() * 40, 0.42 + r() * 0.15], [26 + r() * 45, 1.5 + r() * 0.5], [r() < 0.55 ? 4 + r() * 9 : 0, 0.09]]) for (let a = 0; a < s && q < nT; a += step) grade[q++] = g;
    const climb = d => {
      const t = new Float32Array(nT);
      for (let j = 0; j < nT; j++) {
        let a = j, m = d;
        while (a < nT && m > 0) { const c = step / grade[a]; if (c > m) break; m -= c; a++; }
        t[j] = a * step + (a < nT ? m * grade[a] : 0);
      }
      return t;
    }, s1 = climb(cell), s2 = climb(cell * R2);
    const up = (t, v) => {
      const a = clamp(v / step, 0, nT - 2), j = a | 0, u = a - j;
      return lerp(t[j], t[j + 1], u);
    }, vary = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const [x, y] = metres(i);
      vary[i] = clamp(1 + 0.8 * nK(x / 300, y / 300, 3), 0.5, 1.7);
    }
    const from = (i, m, t) => {
      const v = Z[m] + (up(t, Z[m]) - Z[m]) * vary[i];
      if (v < Z[i]) Z[i] = v;
    };
    for (let g = 0; g < 2; g++) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (x) from(i, i - 1, s1);
        if (y) {
          from(i, i - w, s1);
          if (x) from(i, i - w - 1, s2);
          if (x < w - 1) from(i, i - w + 1, s2);
        }
      }
      for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x;
        if (x < w - 1) from(i, i + 1, s1);
        if (y < h - 1) {
          from(i, i + w, s1);
          if (x) from(i, i + w - 1, s2);
          if (x < w - 1) from(i, i + w + 1, s2);
        }
      }
    }
    G.z.set(Z);
    G.base.fill(0);
    smoothTerrain(G, 0.35, 1);
    return crop(G, W, H);
  }

  // Hills: wide gentle slopes, very different hard and soft rocks, and plains filled by the rivers with hills standing out of them
  function rollingHills(seed, W, H, cell) {
    const r = rng(seed * 57 + 13), nA = noise(seed + 31), nB = noise(seed + 32), nK = noise(seed + 33),
      w0 = Math.round(W * 1.3), h0 = Math.round(H * 1.3), w = Math.ceil(w0 / 2), h = Math.ceil(h0 / 2),
      dx = cell * 2;
    let G = makeGrid(w, h, dx);
    const N = G.N, LX = (w - 1) * dx, LY = (h - 1) * dx, folds = strata(seed, LY);
    const isolated = r() < 0.2, Hp = (isolated ? 370 : 350) + 170 * r(), U = new Float32Array(N),
      K = new Float32Array(N), metres = i => [(i % w) * dx - LX / 2, ((i / w) | 0) * dx - LY / 2],
      T = new Uint8Array(N), bed = new Float32Array(N);
    const ang = r() * 3.14, c = Math.cos(ang), s = Math.sin(ang), side = r() < 0.5 ? -1 : 1, R = Math.hypot(LX, LY) / 2;
    // valley rivers: a large one on one side, another on the opposite side
    // the valley river goes down 26 m from one side to the other
    for (const [off, L] of isolated ? [] : [[side * LY * (0.16 + 0.2 * r()), 2400], [-side * LY * (0.36 + 0.14 * r()), 2000]]) {
      const p = freeCourse(r, nA, nB, [-c * R - s * off, -s * R + c * off], [c * R - s * off, s * R + c * off], 0.6, L, 25);
      p.forEach((q, j) => {
        const X = Math.round((q[0] + LX / 2) / dx), Y = Math.round((q[1] + LY / 2) / dx);
        if (X >= 0 && Y >= 0 && X < w && Y < h) { T[Y * w + X] = 1; bed[Y * w + X] = 26 * (1 - j / p.length); }
      });
    }
    const knolls = [];
    if (isolated) {
      const n = 11 + (r() * 7 | 0), cx = (r() - 0.5) * LX * 0.3, cy = (r() - 0.5) * LY * 0.25;
      for (let k = 0; k < n; k++) knolls.push([cx + (r() - 0.5) * LX * (k ? 0.85 : 0), cy + (r() - 0.5) * LY * (k ? 0.95 : 0), LY * (k ? 0.06 + 0.11 * r() : 0.27), k ? 0.25 + 0.45 * r() : 0.95, r() * 3.14, 1 + r() * 1.3]);
    }
    for (let i = 0; i < N; i++) {
      const [x, y] = metres(i), px = x + 420 * nB(x / 1700, y / 1700, 3), py = y + 420 * nB(x / 1700 + 9, y / 1700, 3);
      let u = 0.55 + 0.75 * smooth(-0.5, 0.6, nA(x / 5200, y / 5200, 2));
      if (isolated) {
        u = 0.02;
        for (const [a, b, q, f, g, e] of knolls) {
          const m = Math.cos(g), n = Math.sin(g), X = ((px - a) * m + (py - b) * n) / e,
            Y = (-(px - a) * n + (py - b) * m) * Math.sqrt(e);
          u += f * Math.exp(-(X * X + Y * Y) / (q * q));
        }
      }
      U[i] = u * 0.5;
      K[i] = 0.02 * Math.exp(1.1 * nK(x / 1700, y / 1700, 3)) * folds(x, y);
      G.base[i] = T[i];
      G.z[i] = T[i] ? bed[i] : (isolated ? 60 * u : 70) + 45 * nB(x / 2100, y / 2100 + 3, 4);
    }
    for (let i = 0; i < N; i++) {
      const x = i % w, y = (i / w) | 0;
      if (!T[i] && (!x || !y || x === w - 1 || y === h - 1)) G.z[i] = isolated ? 0 : G.z[i] * 0.5;
    }
    keepRock(G, K);
    jitterMesh(G, seed + 4, 0.9);
    for (let k = 0; k < 46; k++) {
      erode(G, 22, U, K, 4.2e4, 0);
      landslides(G, isolated ? 0.4 : 0.5, 1);
      smoothTerrain(G, 0.27, 1);
    }
    const v = Float32Array.from(G.z).sort(), k = Hp / Math.max(1, v[(N * 0.998) | 0]);
    for (let i = 0; i < N; i++) G.z[i] *= k;
    record('scaled', G);
    // valley floors as wide as their water allows
    flow(G);
    const cc = [];
    for (let i = 0; i < N; i++) {
      const A = G.acc[i] * dx * dx / 1e6;
      if (T[i] || A > 0.5) cc.push(cradle(i, G.z[i], T[i] ? 150 + 90 * nB((i % w) / 45, ((i / w) | 0) / 45 + 7, 2) : Math.min(130, 30 * Math.pow(A, 0.45))));
    }
    carve(G, cc);
    smoothTerrain(G, 0.5, 1);
    record('floors', G);
    // the river plain rises gently and covers the feet of the hills
    const floorLevel = isolated ? Hp * (0.02 + 0.03 * r()) : Hp * 0.008, gx = (r() - 0.5) * 0.002,
      gy = (r() - 0.5) * 0.002, m = isolated ? 7 : 2.5;
    for (let i = 0; i < N; i++) {
      const [x, y] = metres(i), p = floorLevel + gx * x + gy * y + 1.5 * nA(x / 900, y / 900, 3), d = G.z[i] - p;
      G.z[i] = p + (d > m * 12 ? d : m * Math.log1p(Math.exp(d / m)));
    }
    const lo = isolated ? Math.max(0, floorLevel - 14) : 0;
    for (let i = 0; i < N; i++) G.z[i] -= lo;
    record('plain', G);
    G = resample(G, w0, h0, cell);
    for (let i = 0; i < G.N; i++) {
      const x = (i % w0) * cell, y = ((i / w0) | 0) * cell, q = G.z[i];
      G.z[i] = q + 4.5 * nK(x / 210, y / 210, 4) * smooth(25, 90, q);
    }
    return crop(G, W, H);
  }

  // like crop, but with sea: z <= 0 becomes a smooth sea floor
  // A landscape carved by rivers on double cells, then flooded until the wanted share of land is left
  function drownedLand(G, seed, U, K, o) {
    const N = G.N, dx = G.dx;
    keepRock(G, K);
    jitterMesh(G, seed + 4, 0.9);
    for (let k = 0; k < o.rounds; k++) {
      erode(G, 22, U, K, o.A0, 0);
      landslides(G, o.cut, 1);
      smoothTerrain(G, o.creep, 1);
    }
    const v = Float32Array.from(G.z).sort(), k0 = 1 / Math.max(1, v[(N * 0.998) | 0]);
    for (let i = 0; i < N; i++) G.z[i] *= k0 * o.tall;
    record('scaled', G);
    const cx = [];
    for (let y = (G.h * 0.115) | 0; y < G.h * 0.885; y++) for (let x = (G.w * 0.115) | 0; x < G.w * 0.885; x++) cx.push(G.z[y * G.w + x]);
    cx.sort((a, b) => a - b);
    const q = cx[Math.floor((1 - o.land) * (cx.length - 1))];
    for (let i = 0; i < N; i++) G.z[i] -= q;
    if (o.fullness) {
      let mx = 1;
      for (let i = 0; i < N; i++) if (G.z[i] > mx) mx = G.z[i];
      for (let i = 0; i < N; i++) if (G.z[i] > 0) G.z[i] = mx * Math.pow(G.z[i] / mx, o.fullness);
    }
    record('sea', G);
    if (o.valley) {
      G.base.fill(0);
      flow(G);
      const cc = [];
      for (let i = 0; i < N; i++) {
        const A = G.acc[i] * dx * dx / 1e6;
        if (A > 0.5 && G.z[i] > 0) cc.push(cradle(i, G.z[i], Math.min(220, o.valley * 0.8 * Math.pow(A, 0.45))));
      }
      carve(G, cc);
    }
  }

  // Coast: a piece of mainland that goes on beyond the map, with mountains inland and a sea that has entered the valleys
  function coastline(seed, W, H, cell) {
    const r = rng(seed * 71 + 3), nA = noise(seed + 41), nB = noise(seed + 42), nK = noise(seed + 43),
      w0 = Math.round(W * 1.3), h0 = Math.round(H * 1.3);
    let G = makeGrid(Math.ceil(w0 / 2), Math.ceil(h0 / 2), cell * 2);
    const { w, h, dx, N } = G, LX = (w - 1) * dx, LY = (h - 1) * dx,
      ang = (r() < 0.5 ? 1.57 : -1.57) + (r() - 0.5) * 1.5, c = Math.cos(ang), s = Math.sin(ang), style = r(),
      land = 0.6 + 0.18 * r(), rocky = style < 0.4, U = new Float32Array(N), K = new Float32Array(N),
      metres = i => [(i % w) * dx - LX / 2, ((i / w) | 0) * dx - LY / 2];
    const along = Math.abs(c) * LX + Math.abs(s) * LY, crest = along * (0.12 + 0.2 * r()), folds = strata(seed, LY),
      capes = [0, 1, 2].map(() => [(r() - 0.5) * 1.3, 0.35 + 0.5 * r(), 500 + 900 * r()]), gx = r() * 40;
    for (let i = 0; i < N; i++) {
      // e: 0 offshore, 1 inland
      const [x, y] = metres(i), px = x + 500 * nB(x / 2300, y / 2300, 3),
        py = y + 500 * nB(x / 2300 + 9, y / 2300, 3), a = px * c + py * s, b = -px * s + py * c,
        e = a / along + 0.5;
      let u = 0.06 + 0.55 * smooth(0.1, 0.75, e) + 0.75 * Math.exp(-(((a - crest - 700 * nA(b / 4200, gx, 2)) / 900) ** 2)) * (0.7 + 0.6 * nA(b / 2600, gx + 5, 2)) + 0.35 * nA(x / 3600, y / 3600, 2);
      for (const [q, f, l] of capes) u += f * 0.6 * Math.exp(-(((b - q * along) / l) ** 2)) * smooth(-0.05, 0.25, e) * smooth(0.75, 0.4, e);
      U[i] = Math.max(0.02, u) * 0.5;
      K[i] = 0.02 * Math.exp(0.9 * nK(x / 1700, y / 1700, 3)) * folds(x, y);
      const X = i % w, Y = (i / w) | 0, lip = !X || !Y || X === w - 1 || Y === h - 1;
      G.base[i] = e < 0.02 || lip && e < 0.5 ? 1 : 0;
      G.z[i] = G.base[i] ? 0 : 60 * e + 40 * nB(x / 2100, y / 2100 + 3, 4) + 30;
      if (lip && !G.base[i]) G.z[i] *= 0.6;
    }
    drownedLand(G, seed, U, K, { rounds: 42, A0: 3e4, cut: 0.6, creep: 0.16, tall: 620 + 260 * r(), land, valley: 38, fullness: 0.88 });
    smoothTerrain(G, 0.4, 1);
    beaches(G, rocky ? 120 : 260 + 220 * r(), rocky ? 2 : 8, nA);
    const m = 4;
    for (let i = 0; i < N; i++) if (G.z[i] > 0) {
      const d = G.z[i] - 3;
      G.z[i] = Math.max(1.2, 0.6 + (d > 60 ? d : m * Math.log1p(Math.exp(d / m))));
    }
    record('beach', G);
    return finish(G, w0, h0, W, H, cell, nK, nA, 40, 25, rocky ? 26 : 10);
  }

  // From the wide grid to the fine one: broken shoreline, small forms, cleaning
  function finish(G, w0, h0, W, H, cell, nK, nA, minLand, minSea, shore) {
    for (let i = 0; i < G.N; i++) if (G.z[i] <= 0) G.z[i] = Math.max(-40, G.z[i] - 1.5);
    const Q = resample(G, w0, h0, cell);
    for (let i = 0; i < Q.N; i++) {
      const x = (i % w0) * cell, y = ((i / w0) | 0) * cell, q = Q.z[i];
      Q.z[i] = q + 4 * nK(x / 210, y / 210, 4) * smooth(12, 80, q) + (q < shore * 2 && q > -shore ? shore * 0.35 * nA(x / 330, y / 330, 4) * smooth(shore * 2, shore * 0.4, Math.abs(q)) : 0);
    }
    cleanup(Q, minLand, minSea);
    return cropSea(Q, W, H, cell);
  }

  // Islands: the tops of a drowned landscape, or young volcanoes with a crater or a caldera
  function archipelago(seed, W, H, cell) {
    const r = rng(seed * 83 + 5), nA = noise(seed + 51), nB = noise(seed + 52), nK = noise(seed + 53),
      w0 = Math.round(W * 1.3), h0 = Math.round(H * 1.3);
    let G = makeGrid(Math.ceil(w0 / 2), Math.ceil(h0 / 2), cell * 2);
    const { w, h, dx, N } = G, LX = (w - 1) * dx, LY = (h - 1) * dx, volcanic = r() < 0.4, g0 = r() * 3.14,
      U = new Float32Array(N), K = new Float32Array(N),
      metres = i => [(i % w) * dx - LX / 2, ((i / w) | 0) * dx - LY / 2], is = [],
      n = volcanic ? 3 + (r() * 3 | 0) : 5 + (r() * 5 | 0);
    for (let k = 0, g = 0; k < n && g < 400; g++) {
      const x = (r() - 0.5) * LX * 0.95, y = (r() - 0.5) * LY * 0.95, q = LY * (k < 2 ? 0.2 + 0.1 * r() : 0.05 + 0.1 * r());
      if (is.some(b => Math.hypot(b.x - x, b.y - y) < (b.q + q) * (volcanic ? 1.05 : 0.8))) continue;
      const e = volcanic ? 1 + 0.25 * r() : 1.2 + 1.1 * r(), a = g0 + (r() - 0.5) * 0.9;
      is.push({ x, y, q, e, c: Math.cos(a), s: Math.sin(a), f: k < 2 ? 1 : 0.35 + 0.4 * r(), calderaSize: r() < 0.55 && k < 2 ? 0.28 + 0.2 * r() : 0.09, gap: r() * 6.283 });
      k++;
    }
    for (let i = 0; i < N; i++) {
      const [x, y] = metres(i), am = volcanic ? 260 : 520, px = x + am * nB(x / 1900, y / 1900, 3),
        py = y + am * nB(x / 1900 + 9, y / 1900, 3);
      let u = 0, cone = 0;
      for (const b of is) {
        const X = ((px - b.x) * b.c + (py - b.y) * b.s) / b.e,
          Y = (-(px - b.x) * b.s + (py - b.y) * b.c) * Math.sqrt(b.e), d = Math.hypot(X, Y) / b.q;
        u += b.f * Math.exp(-d * d * 1.3);
        if (d < 1.9) {
          let v = b.f * Math.pow(Math.max(0, 1 - d / 1.75), 1.35);
          if (d < b.calderaSize * 1.6) {
            const lip = b.f * Math.pow(1 - b.calderaSize / 1.75, 1.35),
              broken = b.calderaSize > 0.2 ? smooth(0.5, 1, Math.cos(Math.atan2(Y, X) - b.gap)) : 0;
            v = Math.min(v, lip * (b.calderaSize > 0.2 ? 0.05 : 0.6) + lip * 1.1 * smooth(b.calderaSize * 0.75, b.calderaSize * 1.15, d) * (1 - broken));
          }
          cone = Math.max(cone, v);
        }
      }
      const X = i % w, Y = (i / w) | 0;
      G.base[i] = !X || !Y || X === w - 1 || Y === h - 1 ? 1 : 0;
      U[i] = volcanic ? 0 : (0.015 + u) * 0.5;
      K[i] = (volcanic ? 0.004 : 0.02) * Math.exp(0.9 * nK(x / 1700, y / 1700, 3));
      G.z[i] = G.base[i] ? 0 : volcanic ? cone * 520 + 20 * nB(x / 900, y / 900, 4) * smooth(0, 0.2, cone) + 1 : 60 * u + 30 * nB(x / 2100, y / 2100, 4) + 20;
    }
    drownedLand(G, seed, U, K, volcanic ? { rounds: 5, A0: 1.5e4, cut: 0.9, creep: 0.15, tall: 330 + 300 * r(), land: 0.3 + 0.2 * r(), valley: 0 } : { rounds: 42, A0: 2.2e4, cut: 0.62, creep: 0.3, tall: 480 + 230 * r(), land: 0.32 + 0.2 * r(), valley: 60, fullness: 0.88 });
    beaches(G, volcanic ? 120 : 200, volcanic ? 2 : 5, nA);
    if (!volcanic) for (let i = 0; i < N; i++) if (G.z[i] > 0) {
      const d = G.z[i] - 12;
      G.z[i] = Math.max(1.2, 0.6 + (d > 90 ? d : 8 * Math.log1p(Math.exp(d / 8))));
    }
    return finish(G, w0, h0, W, H, cell, nK, nA, 14, 25, volcanic ? 16 : 20);
  }

  // Fjords: sharp crests (like Lofoten) or a rounded plateau (like Geiranger). Ice widens the valleys cut by water into a U, then the sea enters
  function iceFjords(seed, W, H, cell) {
    const r = rng(seed * 103 + 7), nA = noise(seed + 71), nB = noise(seed + 72), nK = noise(seed + 73),
      w0 = Math.round(W * 1.3), h0 = Math.round(H * 1.3);
    let G = makeGrid(Math.ceil(w0 / 2), Math.ceil(h0 / 2), cell * 2);
    const { w, h, dx, N } = G, LX = (w - 1) * dx, LY = (h - 1) * dx, U = new Float32Array(N),
      K = new Float32Array(N), metres = i => [(i % w) * dx - LX / 2, ((i / w) | 0) * dx - LY / 2],
      a0 = (r() - 0.5) * 1.4, c = Math.cos(a0), s = Math.sin(a0), wide = 400 + 180 * r(),
      R = Math.hypot(LX, LY) / 2, off = (r() < 0.5 ? -1 : 1) * LY * (0.1 + 0.2 * r()), tall = r() < 0.5,
      land = tall ? 0.76 + 0.1 * r() : 0.6 + 0.14 * r();
    for (const q of freeCourse(r, nA, nB, [-c * R - s * off, -s * R + c * off], [c * R - s * off, s * R + c * off], 0.7, 2600, 25)) {
      const X = Math.round((q[0] + LX / 2) / dx), Y = Math.round((q[1] + LY / 2) / dx);
      if (X >= 0 && Y >= 0 && X < w && Y < h) G.base[Y * w + X] = 1;
    }
    const T = Uint8Array.from(G.base);
    for (let i = 0; i < N; i++) {
      const [x, y] = metres(i), X = i % w, Y = (i / w) | 0;
      if (!X || !Y || X === w - 1 || Y === h - 1) G.base[i] = 1;
      U[i] = (0.6 + 0.45 * nA(x / 3000, y / 3000, 2)) * 0.5;
      K[i] = 0.02 * Math.exp(0.8 * nK(x / 1500, y / 1500, 3));
      G.z[i] = G.base[i] ? 0 : 60 + 50 * nB(x / 1800, y / 1800, 4);
    }
    keepRock(G, K);
    jitterMesh(G, seed + 4, 0.9);
    for (let k = 0; k < 40; k++) {
      erode(G, 22, U, K, 4e4, 0);
      landslides(G, 1.0, 1);
      smoothTerrain(G, 0.12, 1);
    }
    const v = Float32Array.from(G.z).sort(), k0 = (tall ? 900 : 760 + 150 * r()) / Math.max(1, v[(N * 0.998) | 0]);
    for (let i = 0; i < N; i++) G.z[i] *= k0;
    record('scaled', G);
    if (tall) {
      for (let i = 0; i < N; i++) {
        const [x, y] = metres(i), t = 470 + 230 * nA(x / 3300 + 7, y / 3300, 3) + 90 * nB(x / 1100, y / 1100 + 7, 3),
          d = (G.z[i] * 1.5 + 90 - t) / 70;
        if (!G.base[i]) G.z[i] = Math.max(2, t - 70 * Math.log1p(Math.exp(-Math.min(40, d))) + (d > 0 ? 0.22 * (G.z[i] * 1.5 + 90 - t) : 0));
      }
      smoothTerrain(G, 0.6, 5);
    }
    flow(G);
    // glacier trough: as wide as the ice it gathers, almost flat floor, heads shaped like cirques
    const cc = [];
    for (let i = 0; i < N; i++) {
      const A = T[i] ? 3e7 : G.acc[i] * dx * dx, X = i % w, Y = (i / w) | 0;
      if (T[i] || A > (tall ? 1.2e6 : 3.2e5) && !G.base[i]) {
        const q = Math.pow(Math.min(A, 3e7) / 1e6, 0.33),
          l = Math.min(wide, (tall ? 130 : 205) * q) * (1 + 0.3 * nA(X / 26, Y / 26, 2));
        const birth = tall && !T[i] ? smooth(1.2e6, 5e6, A) : 1;
        cc.push({ i, z: G.z[i] - (tall && !T[i] ? 75 * birth : 50 * Math.min(2.2, q)), r: l * 1.75, w: l, t: tall && !T[i] ? 24 + 40 * birth : 62 + 18 * q, p: 2 });
      }
    }
    carve(G, cc);
    landslides(G, 1.25, 1);
    if (tall) smoothTerrain(G, 0.6, 3);
    else smoothTerrain(G, 0.35, 1);
    record('ice', G);
    const cx = [];
    for (let y = (h * 0.115) | 0; y < h * 0.885; y++) for (let x = (w * 0.115) | 0; x < w * 0.885; x++) cx.push(G.z[y * w + x]);
    cx.sort((a, b) => a - b);
    const sea = cx[Math.floor((1 - land) * (cx.length - 1))];
    for (let i = 0; i < N; i++) G.z[i] -= sea;
    record('sea', G);
    return finish(G, w0, h0, W, H, cell, nK, nA, 6, 25, 14);
  }

  // ---------------------------------------------------------------- regions: 100 km and 1000 km
  // Same laws as the small maps, but the map holds the whole story: the mountains that give the water, the lands the river crosses, the sea.
  // Lengths are in pretended 25 m cells (index.js then stretches lengths and heights). level: 1 = 100 km, 2 = 1000 km. Returns pretended metres, sea <= 0
  function region(seed, type, W, H, level_) {
    const r = rng(seed * 137 + CODE[type] * 31 + level_), nA = noise(seed + 81), nB = noise(seed + 82),
      nK = noise(seed + 83), w1 = Math.round(W * 1.12), h1 = Math.round(H * 1.12), LX = (w1 - 1) * 25,
      LY = (h1 - 1) * 25, big = level_ === 2;
    const gridOf = m => {
      const w = Math.round((w1 - 1) / m) + 1, h = Math.round((h1 - 1) / m) + 1;
      return [w, h, LX / (w - 1)];
    }, between = (a, b) => a + (b - a) * r();
    const ang = (r() < 0.5 ? 0 : Math.PI) + (r() < 0.3 ? 1.57 : 0) + (r() - 0.5) * 0.9, c = Math.cos(ang),
      s = Math.sin(ang), along = Math.abs(c) * LX + Math.abs(s) * LY,
      across = Math.abs(s) * LX + Math.abs(c) * LY;
    // e: 0 = low side (sea or plain), 1 = side of the mountains; t: across, -0.5..0.5
    const am = LY * between(0.05, 0.11), wave = LY * between(0.4, 0.7), warp = (x, y) => [x + am * nB(x / wave, y / wave, 4), y + am * nB(x / wave + 9, y / wave + 4, 4)], axes = (x, y) => {
      const [X, Y] = warp(x, y);
      return [(X * c + Y * s) / along + 0.5, (-X * s + Y * c) / across];
    };
    const makeRange = (e0, wi, f, curve, phase) => ({ e0, wi, f, curve, phase }), ridge = (k, e, t) => {
      const q = e - k.e0 - k.curve * (t * t - 0.08) - 0.045 * nA(t * 3.1 + k.phase, k.phase, 3), l = k.wi * (q < 0 ? 1 : 0.75);
      return k.f * Math.exp(-q * q / (l * l)) * (0.72 + 0.6 * nA(t * 4 + 11, k.phase + e * 2, 3));
    };
    const contrast = between(0.7, 1.15) * (type === 'islands' ? 0.6 : 1), folds = strata(seed, LY * 0.6),
      rockAt = (x, y) => Math.exp(contrast * nK(x / (LY * 0.16), y / (LY * 0.16), 4)) * folds(x, y);
    let recipe, A0 = level_ === 1 ? 900 : 300, cut = 0.62, threshold = 0, sunk = 0.03, iceWidth = 0, steps = 0,
      floorWidth = level_ === 1 ? 40 : 16, slowRivers = 0;
    // bed where the main river starts: then it digs its own
    const tracks = [];
    const mainRiver = (e1, bend, L) => {
      const p = e => {
        const t = (r() - 0.5) * 0.35;
        return [((e - 0.5) * along) * c - t * across * s, ((e - 0.5) * along) * s + t * across * c];
      };
      const q = freeCourse(r, nA, nB, p(e1), p(-0.03), bend, L, 25);
      tracks.push(q);
      return q;
    };
    // 1: straight shore with a plain, 0: broken shore
    const liscio = (x, y) => type === 'coast' || type === 'hills' ? smooth(-0.12, 0.18, nA(x / (LY * 0.45) + 21, y / (LY * 0.45), 2)) : 0;
    const seaEdge = (e, t, x, y, a, power) => e - a - power * nA(t * 2.2 + 3, a * 9, 3) - power * 0.45 * (1 - 0.85 * liscio(x, y)) * nB(x / (LY * 0.12), y / (LY * 0.12) + 7, 4);
    // meanders: the direction swings along the course (Langbein and Leopold curve, 1966) and the river stays around the path p
    const meanders = (p, lam, power, phase) => {
      const o = [];
      let [x, y] = p[0], k = 0, s = 0;
      for (let g = 0; g < 60000 && k < p.length - 2; g++) {
        o.push([x, y]);
        let b = 1e18;
        for (let j = k; j < Math.min(p.length, k + 60); j++) {
          const d = (p[j][0] - x) ** 2 + (p[j][1] - y) ** 2;
          if (d < b) { b = d; k = j; }
        }
        const q = p[Math.min(p.length - 1, k + 24)], v = p[k], a = Math.atan2(q[1] - v[1], q[0] - v[0]),
          side = ((x - v[0]) * -Math.sin(a) + (y - v[1]) * Math.cos(a)) / lam,
          h = a - clamp(side * 1.3, -0.9, 0.9) + power * (0.75 + 0.6 * nA(s / lam / 3, phase, 2)) * Math.sin(6.283 * s / (lam * 1.75) + phase + 1.1 * nB(s / lam / 2, phase + 3, 2));
        x += Math.cos(h) * 20;
        y += Math.sin(h) * 20;
        s += 20;
      }
      const f = p[p.length - 1], n = Math.ceil(Math.hypot(f[0] - x, f[1] - y) / 20);
      for (let g = 1; g <= n; g++) o.push([x + (f[0] - x) * g / n, y + (f[1] - y) * g / n]);
      return o;
    };
    if (type === 'coast' || type === 'fjords') {
      const fj = type === 'fjords', a = fj ? between(0.24, 0.34) : between(0.26, 0.4),
        ranges = [makeRange(fj ? a + between(0.16, 0.24) : between(0.62, 0.85), fj ? 0.17 : between(0.09, 0.16), 1, between(-0.4, 0.4), r() * 40)];
      if (!fj && r() < 0.65) ranges.push(makeRange(between(0.45, 0.58), between(0.04, 0.07), between(0.25, 0.55), between(-0.3, 0.3), r() * 40));
      sunk = fj ? 0 : between(0.015, 0.05);
      if (fj) {
        iceWidth = level_ === 1 ? between(330, 520) : between(85, 130);
        cut = 0.95;
      }
      if (!fj) mainRiver(ranges[0].e0, 0.7, LY * 0.25);
      recipe = (x, y) => {
        const [e, t] = axes(x, y), m = seaEdge(e, t, x, y, a, fj ? 0.05 : 0.07), is = nB(x / (LY * 0.1) + 30, y / (LY * 0.1), 3);
        let u = fj ? 0.1 + 0.25 * smooth(0, 0.12, m) : 0.05 + 0.18 * smooth(0, 0.4, m) * (0.8 + 0.7 * nA(x / (LY * 0.2), y / (LY * 0.2), 3));
        if (!fj) u *= 1 - 0.85 * liscio(x, y) * smooth(0.3, 0.08, m);
        for (const k of ranges) u += ridge(k, e, t);
        const island = m > -0.1 && is > (fj ? 0.12 : 0.36 + 0.3 * liscio(x, y));
        return [m > 0 ? u : island ? 0.12 : 0, m > 0 || island ? 0 : 1, smooth(0, 0.6, m)];
      };
      // all mountains, cut by a few wide deep valleys
    } else if (type === 'mountains') {
      const n = 3 + (r() * 2 | 0), ranges = [];
      for (let k = 0; k < n; k++) ranges.push(makeRange(0.12 + 0.8 * (k + 0.2 + 0.6 * r()) / n, between(0.06, 0.12), between(0.25, 0.7), between(-0.6, 0.6), r() * 40));
      const tall = between(0.5, 0.95);
      sunk = 0;
      cut = 0.8;
      floorWidth *= 1.3;
      mainRiver(between(0.75, 0.92), 0.8, LY * 0.22);
      if (r() < 0.7) mainRiver(between(0.6, 0.85), 0.7, LY * 0.2);
      recipe = (x, y) => {
        const [e, t] = axes(x, y);
        let u = tall * (0.55 + 0.5 * smooth(-0.05, 0.3, e)) * (0.9 + 0.5 * nA(x / (LY * 0.3), y / (LY * 0.3), 3));
        for (const k of ranges) u += ridge(k, e, t);
        return [Math.max(0.1, u), 0, 0.5 * smooth(0, 1, e)];
      };
    } else if (type === 'hills') {
      const n = 2 + (r() * 2 | 0), ranges = [makeRange(between(0.93, 1.02), 0.13, 1, between(-0.3, 0.3), r() * 40)], knolls = [];
      for (let k = 0; k < n; k++) knolls.push(makeRange(between(0.2, 0.75), between(0.05, 0.12), between(0.12, 0.34), between(-0.6, 0.6), r() * 40));
      mainRiver(0.88, 0.8, LY * 0.22);
      if (r() < 0.6) mainRiver(0.84, 0.7, LY * 0.18);
      sunk = 0.008;
      const sea = big || r() < 0.35 ? between(0.05, 0.14) : -1;
      recipe = (x, y) => {
        const [e, t] = axes(x, y);
        let u = 0.045 + 0.07 * smooth(-0.1, 0.5, nA(x / (LY * 0.35), y / (LY * 0.35), 3)) + 0.06 * smooth(-0.05, 0.5, nK(x / (LY * 0.085) + 31, y / (LY * 0.085), 3));
        for (const k of knolls) u += ridge(k, e, t);
        u += ridge(ranges[0], e, t) * (big ? 1 : 0.8);
        return [u, sea > 0 && seaEdge(e, t, x, y, sea, 0.05) < 0 ? 1 : 0, 0.45 * smooth(0, 1, e)];
      };
    } else if (type === 'canyon') {
      const ranges = makeRange(between(0.95, 1.02), 0.1, 1, between(-0.2, 0.2), r() * 40),
        a = big ? between(0.14, 0.24) : between(0.02, 0.14), b = between(0.78, 0.86),
        ledges = [between(0.3, 0.45), between(0.5, 0.68)];
      mainRiver(0.9, 1.3, LY * 0.13);
      if (r() < 0.7) mainRiver(0.86, 1, LY * 0.12);
      sunk = 0;
      threshold = (level_ === 1 ? 3e6 : 8e5) * between(0.6, 1.8);
      cut = 1.15;
      steps = 1;
      floorWidth *= 0.6;
      const sea = big ? between(0.04, 0.1) : -1;
      recipe = (x, y) => {
        const [e, t] = axes(x, y), q = e + 0.05 * nA(t * 5, 2.2, 3);
        let u = 0.03 + (big ? 0.42 : 0.5) * smooth(a, a + 0.035, q) * (0.75 + 0.18 * smooth(ledges[0], ledges[0] + 0.02, q) + 0.16 * smooth(ledges[1], ledges[1] + 0.02, q) + 0.12 * nA(x / (LY * 0.5), y / (LY * 0.5), 2)) + ridge(ranges, e, t) * (big ? 0.6 : 0.22);
        return [u, sea > 0 && seaEdge(e, t, x, y, sea, 0.04) < 0 ? 1 : 0, smooth(a, a + 0.05, q) * 0.8 + 0.2 * e, smooth(a, a + 0.06, q) * smooth(b + 0.1, b, q)];
      };
    } else if (type === 'amazon') {
      const ranges = [makeRange(big ? between(0.88, 0.95) : 1.04, big ? 0.06 : 0.08, big ? 1 : 0.55, between(-0.3, 0.3), r() * 40)];
      if (big) ranges.push(makeRange(ranges[0].e0 - 0.1, 0.035, 0.3, ranges[0].curve, r() * 40));
      const sea = big ? between(0.03, 0.08) : -1, shields = big ? [[between(0.25, 0.5), -0.42], [between(0.2, 0.45), 0.44]] : [];
      slowRivers = 1;
      sunk = 0;
      mainRiver(big ? 0.8 : 0.95, 0.6, LY * 0.4);
      const wide = tracks[0];
      const lam = LY * (big ? between(0.06, 0.08) : between(0.17, 0.23));
      tracks[0] = meanders(wide, lam, 1.75, r() * 6);
      const n = 3 + (r() * 3 | 0);
      for (let k = 0; k < n; k++) {
        const trib = tracks[0], j = Math.floor(trib.length * (0.15 + 0.7 * (k + r() * 0.8) / n)), q = trib[j],
          up = k % 2 ? -1 : 1, e1 = clamp((q[0] * c + q[1] * s) / along + 0.5 + between(0.15, 0.45), 0, 0.93),
          t1 = up * between(0.3, 0.52),
          p = [((e1 - 0.5) * along) * c - t1 * across * s, ((e1 - 0.5) * along) * s + t1 * across * c];
        tracks.push(meanders(freeCourse(r, nB, nA, p, q, 0.5, LY * 0.3, 25), lam * between(0.4, 0.6), 1.6, r() * 6));
        tracks[tracks.length - 1].from = j / trib.length;
      }
      floorWidth *= 2;
      recipe = (x, y) => {
        const [e, t] = axes(x, y);
        let u = 0.008 + 0.012 * smooth(-0.2, 0.5, nA(x / (LY * 0.2), y / (LY * 0.2), 3));
        for (const k of ranges) u += ridge(k, e, t);
        for (const [a, b] of shields) u += 0.07 * Math.exp(-(((e - a) / 0.16) ** 2) - (((t - b) / 0.14) ** 2));
        return [u, sea > 0 && seaEdge(e, t, x, y, sea, 0.03) < 0 ? 1 : 0, 0.25 * e];
      };
      // islands and atolls: groups that differ from each other, and a lot of sea
    } else {
      const is = [], cx = () => (r() - 0.5) * LX * 0.78, cy = () => (r() - 0.5) * LY * 0.74,
        place = (x, y, q, e, a, f, calderaSize, alive, ring) => is.push({ x, y, q, e, c: Math.cos(a), s: Math.sin(a), f, calderaSize, alive, ring, gap: r() * 6.283 });
      // hot spot: the tall volcano at one end, then more and more worn islands, then only coral rings
      if (type === 'atoll') {
        const rows = level_ === 1 ? 1 : 2 + (r() * 2 | 0);
        for (let f = 0; f < rows; f++) {
          const a = ang + (r() - 0.5) * 0.7, n = level_ === 1 ? 4 + (r() * 4 | 0) : 9 + (r() * 9 | 0), x0 = cx() * 0.35,
            y0 = level_ === 1 ? cy() * 0.3 : (f - (rows - 1) / 2) * LY * 0.36, cu = (r() - 0.5) * 0.9;
          for (let k = 0; k < n; k++) {
            const p = k / (n - 1) - 0.5, x = x0 + p * LX * 0.86 * Math.cos(a) + (r() - 0.5) * LY * 0.1,
              y = y0 + p * LX * 0.86 * Math.sin(a) + cu * LY * p * p + (r() - 0.5) * LY * 0.12, age = k / (n - 1),
              q = LY * (level_ === 1 ? between(0.06, 0.13) : between(0.018, 0.045));
            place(x, y, age < 0.3 ? q * 0.9 : q, between(1, 1.7), r() * 3.14, age < 0.55 ? (1 - age) * between(0.7, 1) : 0, 0.1, 1, age > 0.12 ? 1 : 0);
          }
        }
      } else {
        const groups = level_ === 1 ? 3 + (r() * 3 | 0) : 5 + (r() * 5 | 0), modes = ['arc', 'ridges', 'large', 'low', 'caldera'],
          g0 = r() * 5 | 0;
        for (let g = 0; g < groups; g++) {
          const m = g ? modes[(g0 + g) % 5] : 'large', X = cx(), Y = cy(), a = r() * 3.14,
            m1 = LY * between(0.85, 1.15) * (level_ === 1 ? 1 : 0.8);
          if (m === 'arc') {
            const n = 5 + (r() * 6 | 0), cu = between(-1.4, 1.4), L = m1 * between(0.5, 0.85);
            for (let k = 0; k < n; k++) {
              const p = k / (n - 1) - 0.5, b = cu * p * p * L;
              place(X + p * L * Math.cos(a) - b * Math.sin(a), Y + p * L * Math.sin(a) + b * Math.cos(a), m1 * between(0.02, 0.05), between(1, 1.4), a, between(0.35, 0.9), 0.09, 1);
            }
          } else if (m === 'ridges') {
            const n = 4 + (r() * 5 | 0);
            for (let k = 0; k < n; k++) place(X + (r() - 0.5) * m1 * 0.45, Y + (r() - 0.5) * m1 * 0.4, m1 * between(0.025, 0.07), between(1.8, 3.2), a + (r() - 0.5) * 0.4, between(0.3, 0.7), 0, 0);
          } else if (m === 'large') {
            const n = 3 + (r() * 3 | 0), q = m1 * between(0.09, 0.15);
            for (let k = 0; k < n; k++) place(X * 0.7 + (k - n / 2) * q * 1.1 * Math.cos(a) + (r() - 0.5) * q, Y * 0.7 + (k - n / 2) * q * 1.1 * Math.sin(a) + (r() - 0.5) * q, q * between(0.7, 1.2), between(1.1, 1.8), a + (r() - 0.5) * 0.6, between(0.6, 1), 0, 0);
          } else if (m === 'low') {
            const n = 10 + (r() * 14 | 0);
            for (let k = 0; k < n; k++) place(X + (r() - 0.5) * m1 * 0.42, Y + (r() - 0.5) * m1 * 0.36, m1 * between(0.007, 0.028), between(1, 2.2), r() * 3.14, between(0.06, 0.2), 0, 0);
          } else place(X, Y, m1 * between(0.05, 0.09), 1.15, a, between(0.7, 1), between(0.3, 0.45), 1);
        }
      }
      sunk = 0;
      const shape = (x, y) => {
        const q0 = LY * 0.02, px = x + q0 * nB(x / (LY * 0.07), y / (LY * 0.07), 4),
          py = y + q0 * nB(x / (LY * 0.07) + 9, y / (LY * 0.07), 4);
        let u = 0, cone = 0, young = 0, coral = 0;
        for (const b of is) {
          const X = ((px - b.x) * b.c + (py - b.y) * b.s) / Math.sqrt(b.e),
            Y = (-(px - b.x) * b.s + (py - b.y) * b.c) * Math.sqrt(b.e), d = Math.hypot(X, Y) / b.q;
          if (d > 2.6) continue;
          const bo = d * (1 + 0.3 * nK(px / (b.q * 1.1), py / (b.q * 1.1), 3));
          if (b.f && b.alive) {
            const R = b.ring ? 0.62 : 1;
            let v = bo < R ? b.f * Math.pow(1 - bo / R, 1.3) : 0;
            if (b.calderaSize && d < b.calderaSize * 1.5 * R) {
              const lip = b.f * Math.pow(1 - b.calderaSize, 1.3),
                broken = b.calderaSize > 0.2 ? smooth(0.4, 0.9, Math.cos(Math.atan2(Y, X) - b.gap)) : 0;
              v = Math.min(v, lip * (b.calderaSize > 0.2 ? -0.1 : 0.6) + lip * 1.1 * smooth(b.calderaSize * 0.75 * R, b.calderaSize * 1.15 * R, d) * (1 - broken));
            }
            if (v > cone) { cone = v; young = 1; }
          } else if (b.f) u += b.f * Math.exp(-bo * bo * 1.4) * (bo < 1.35 ? 1 : 0);
          if (b.ring) {
            const sp = Math.max(0.08, 40 / b.q), g = Math.atan2(Y, X),
              hollow = nK(Math.cos(g) * 1.7 + b.x * 0.01, Math.sin(g) * 1.7 + b.y * 0.01, 3);
            if (Math.abs(bo - 1) < sp * (0.8 + hollow) && hollow > -0.2) coral = 1;
          }
        }
        return [u, cone, young, coral];
      };
      recipe = (x, y) => {
        const [u, cone, gi, co] = shape(x, y), t = u > 0.1 || cone > 0.02;
        return [gi ? 0.05 : type !== 'islands' ? u * 1.1 : (0.05 + 0.12 * Math.min(1.2, u)) * (1 + 0.9 * nA(x / (LY * 0.16), y / (LY * 0.16), 3)), t ? 0 : 1, 0, 0, gi ? cone : 0, co && !t ? 1 : 0];
      };
    }
    // islands: every side slides at a slightly different slope, or mountains become pyramids with flat faces
    let steep = null;
    const slide = (Q, f) => {
      if (type !== 'islands') return cut * f;
      if (!steep || steep.length !== Q.N) {
        steep = new Float32Array(Q.N);
        for (let i = 0; i < Q.N; i++) {
          const x = (i % Q.w) * Q.dx, y = ((i / Q.w) | 0) * Q.dx;
          steep[i] = 1.0 + 0.45 * nB(x / 420, y / 420, 4) * 1.6;
        }
      }
      return f === 1 ? steep : steep.map(q => q * f);
    };
    // first grid: wide, many rounds
    let G, U, K, Z0, tableland, cone, coral;
    const fields = Q => {
      U = new Float32Array(Q.N);
      K = new Float32Array(Q.N);
      Z0 = new Float32Array(Q.N);
      tableland = new Float32Array(Q.N);
      cone = new Float32Array(Q.N);
      coral = new Uint8Array(Q.N);
      const rim = type === 'islands' || type === 'atoll';
      for (let i = 0; i < Q.N; i++) {
        const X = i % Q.w, Y = (i / Q.w) | 0, x = X * Q.dx - LX / 2, y = Y * Q.dx - LY / 2, v = recipe(x, y),
          side = !X || !Y || X === Q.w - 1 || Y === Q.h - 1, e = (x * c + y * s) / along + 0.5;
        U[i] = Math.max(0.006, v[0]) * 0.5;
        K[i] = 0.02 * rockAt(x, y) * (v[4] ? 0.12 : 1);
        Q.base[i] = v[1] || side && (rim || e < 0.12) ? 1 : 0;
        Z0[i] = v[2];
        tableland[i] = v[3] || 0;
        cone[i] = v[4] || 0;
        coral[i] = v[5] || 0;
      }
    };
    const bed = Q => {
      const T = new Uint8Array(Q.N);
      for (const p of tracks) for (const q of p) {
        const X = Math.round((q[0] + LX / 2) / Q.dx), Y = Math.round((q[1] + LY / 2) / Q.dx);
        if (X >= 0 && Y >= 0 && X < Q.w && Y < Q.h) T[Y * Q.w + X] = 1;
      }
      return T;
    };
    // the sides of the map are water divides: water leaves only from the low side
    const wall = Q => {
      for (let i = 0; i < Q.N; i++) {
        const X = i % Q.w, Y = (i / Q.w) | 0;
        if ((!X || !Y || X === Q.w - 1 || Y === Q.h - 1) && !Q.base[i]) {
          let v = 0;
          for (let d = 0; d < 8; d++) {
            const a = X + DX[d], b = Y + DY[d];
            if (a > 0 && b > 0 && a < Q.w - 1 && b < Q.h - 1) v = Math.max(v, Q.z[b * Q.w + a]);
          }
          Q.z[i] = v + 6;
        }
      }
    };
    G = makeGrid(...gridOf(4));
    fields(G);
    jitterMesh(G, seed + 5, 0.9);
    const T = bed(G), dT = tracks.length ? distance(T, G.w, G.h, G.dx) : null, dM = distance(G.base, G.w, G.h, G.dx);
    for (let i = 0; i < G.N; i++) {
      const x = (i % G.w) * G.dx, y = ((i / G.w) | 0) * G.dx;
      G.z[i] = G.base[i] ? 0 : cone[i] ? cone[i] * 520 : Math.max(1, (20 + (tableland[i] ? 90 : 190) * Z0[i] + (type === 'hills' ? 55 : 26) * nB(x / (LY * 0.13), y / (LY * 0.13) + 3, 4)) * smooth(0, LY * 0.06, dM[i]) + 2) + (dT ? Math.min(60, dT[i] * 0.045) : 0);
      if (dT && T[i]) K[i] *= 2;
    }
    const rounds = type === 'islands' ? 70 : type === 'atoll' ? 22 : 50;
    for (let k = 0; k < rounds; k++) {
      wall(G);
      erode(G, 22, U, K, A0 * 1.3, threshold);
      landslides(G, slide(G, 0.8), 1);
      if (k % 6 === 5) smoothTerrain(G, steps ? 0.08 : 0.2, 1);
    }
    const v = Float32Array.from(G.z).sort(), k0 = (type === 'islands' ? 470 : 620) / Math.max(1, v[(G.N * 0.9995) | 0]);
    for (let i = 0; i < G.N; i++) G.z[i] *= k0;
    record('scaled', G);
    G = resample(G, ...gridOf(2));
    fields(G);
    jitterMesh(G, seed + 6, 0.9);
    const roughen = (Q, a) => {
      for (let i = 0; i < Q.N; i++) {
        if (Q.base[i]) Q.z[i] = 0;
        else Q.z[i] = Math.max(0.5, Q.z[i] + a * (slowRivers ? 0.25 : 1) * nB((i % Q.w) * Q.dx / 170, ((i / Q.w) | 0) * Q.dx / 170, 2) * smooth(0, 60, Q.z[i]));
      }
    };
    roughen(G, 7);
    for (let i = 0; i < G.N; i++) U[i] *= k0;
    for (let k = 0; k < 12; k++) {
      wall(G);
      erode(G, 10, U, K, A0, threshold);
      landslides(G, slide(G, 1), 1);
      if (steps) smoothTerrain(G, 0.25, 1);
    }
    const U2 = Object.assign(makeGrid(G.w, G.h, G.dx), { z: U }),
      K2 = Object.assign(makeGrid(G.w, G.h, G.dx), { z: K }),
      S2 = Object.assign(makeGrid(G.w, G.h, G.dx), { z: tableland }),
      B2 = Object.assign(makeGrid(G.w, G.h, G.dx), { z: Float32Array.from(G.base) }),
      C2 = Object.assign(makeGrid(G.w, G.h, G.dx), { z: Float32Array.from(coral) });
    const F = gridOf(1);
    G = resample(G, ...F);
    U = resample(U2, ...F).z;
    K = resample(K2, ...F).z;
    tableland = resample(S2, ...F).z;
    const Bf = resample(B2, ...F).z;
    coral = resample(C2, ...F).z;
    for (let i = 0; i < G.N; i++) {
      const X = i % G.w, Y = (i / G.w) | 0;
      G.base[i] = Bf[i] + 0.35 * nB(X / 7, Y / 7, 3) > 0.5 ? 1 : 0;
      K[i] = Math.max(1e-4, K[i]);
      U[i] = Math.max(0, U[i]);
    }
    jitterMesh(G, seed + 7, 0.8);
    roughen(G, 3);
    for (let k = 0; k < 4; k++) {
      wall(G);
      erode(G, 5, U, K, A0, threshold);
      landslides(G, slide(G, 1), 1);
      if (steps) smoothTerrain(G, 0.35, 1);
    }
    flow(G);
    keepRock(G, K);
    const { z, N, w, h } = G;
    // large valleys widen into a U and go below the sea
    if (iceWidth) {
      const cc = [], A1 = level_ === 1 ? 1.2e6 : 5e5;
      for (let i = 0; i < N; i++) {
        const A = G.acc[i] * 625;
        if (G.base[i] || A < A1) continue;
        const q = Math.pow(Math.min(A, 2.5e7) / 1e6, 0.36),
          l = Math.min(iceWidth, iceWidth * 0.36 * q) * (1 + 0.3 * nA((i % w) / 40, ((i / w) | 0) / 40, 2));
        cc.push({ i, z: z[i] * 0.72 - 34 * Math.min(2, q), r: l * 1.6, w: l, t: 46 + 14 * q, p: 2 });
      }
      carve(G, cc);
      landslides(G, 1.1, 1);
      smoothTerrain(G, 0.35, 1);
      record('ice', G);
    } else {
      const cc = [];
      for (let i = 0; i < N; i++) {
        const A = G.acc[i] * 625;
        if (!G.base[i] && A > 1e6) cc.push(cradle(i, z[i], Math.min(floorWidth * 3, floorWidth * 0.7 * Math.pow(A / 1e6, 0.36))));
      }
      carve(G, cc);
      record('floors', G);
    }
    if (steps) {
      const st = [], tot = 640;
      let a = 0;
      while (a < tot) {
        const b = 16 + 30 * r();
        st.push([a, b, 0.25 + 0.35 * r()]);
        a += b;
      }
      for (let i = 0; i < N; i++) {
        if (tableland[i] < 0.05 || G.base[i]) continue;
        const q = z[i] + 7 * nK((i % w) / 90, ((i / w) | 0) / 90, 3);
        let k = 0;
        while (k < st.length - 1 && q > st[k][0] + st[k][1]) k++;
        const p = clamp((q - st[k][0]) / st[k][1], 0, 1), g = st[k][2];
        z[i] += (p < 1 - g ? p * 0.35 / (1 - g) : 0.35 + (p - 1 + g) / g * 0.65) * st[k][1] * tableland[i] * 0.85 - p * st[k][1] * tableland[i] * 0.85;
      }
      record('walls', G);
    }
    smoothTerrain(G, steps ? 0.12 : 0.3, 1);
    if (sunk) for (let i = 0; i < N; i++) if (!G.base[i]) {
      const x = (i % w) * 25 - LX / 2, y = ((i / w) | 0) * 25 - LY / 2;
      z[i] -= sunk * 620 * smooth(1, 0, z[i] / 120) * (1 - 0.95 * liscio(x, y));
    }
    if (type === 'coast') beaches(G, level_ === 1 ? 330 : 180, 5, (a, b) => 1.6 * (0.5 - liscio(a * 1300 - LX / 2, (b - 3) * 1300 - LY / 2)));
    if (coral) for (let i = 0; i < N; i++) if (coral[i] > 0.45 && z[i] < 2) { z[i] = 2 + 3 * coral[i]; G.base[i] = 0; }
    for (let i = 0; i < N; i++) if (G.base[i]) z[i] = -2;
    else if (z[i] > 0) z[i] = Math.max(1.2, z[i]);
    // riverbeds go where the meanders want them (erosion alone would straighten them): downstream wide water almost at sea level, upstream a bed that rises slowly, with its plain around
    if (type === 'amazon') {
      const f0 = big ? 0.5 : 0, riverbeds = [], seen = new Set(), beds = [], land = Float32Array.from(z);
      // the bed follows the real plain, a few metres below, and always goes down: this way the bends find no short cuts
      tracks.forEach((p, n) => {
        seen.clear();
        const mouth = n ? beds[Math.min(beds.length - 1, Math.floor(p.from * beds.length))] : 0;
        let b = 1e9;
        p.forEach((q, k) => {
          const X = (q[0] + LX / 2) / 25, Y = (q[1] + LY / 2) / 25, x0 = clamp(Math.round(X), 0, w - 1),
            y0 = clamp(Math.round(Y), 0, h - 1), f = k / p.length;
          let v = land[y0 * w + x0] - 7;
          if (!n) v *= f >= f0 ? 0 : smooth(f0, f0 - 0.2, f);
          else v = mouth + Math.max(0, v - mouth) * smooth(1, 0.85, f);
          b = Math.max(0, Math.min(b, v));
          if (!n) beds[k] = b;
          const c = y0 * 4096 + x0;
          if (seen.has(c)) return;
          seen.add(c);
          riverbeds.push([X, Y, b + (1 - f) * 0.4, n ? 0 : f, n]);
        });
      });
      const V = new Float32Array(N).fill(1e9);
      for (const [X, Y, B, f, n] of riverbeds) {
        const R = n ? 7 : 13;
        for (let y = Math.max(0, Math.ceil(Y - R)); y <= Math.min(h - 1, Y + R); y++) for (let x = Math.max(0, Math.ceil(X - R)); x <= Math.min(w - 1, X + R); x++) {
          const d = Math.hypot(x - X, y - Y), v = B + 3 + 0.8 * d + 1.2 * Math.max(0, d - R * 0.45);
          if (v < V[y * w + x]) V[y * w + x] = v;
        }
      }
      for (let i = 0; i < N; i++) if (z[i] > V[i]) z[i] = V[i];
      for (const [X, Y, B, f, n] of riverbeds) {
        const x0 = Math.round(X), y0 = Math.round(Y), i = y0 * w + x0;
        if (x0 < 0 || y0 < 0 || x0 >= w || y0 >= h) continue;
        if (n || f < f0) { z[i] = Math.min(z[i], B + 1.2); continue; }
        const R = big ? 0.6 + 1.3 * f : 1.4 + 3.6 * f;
        for (let y = Math.max(0, Math.ceil(Y - R)); y <= Math.min(h - 1, Y + R); y++) for (let x = Math.max(0, Math.ceil(X - R)); x <= Math.min(w - 1, X + R); x++) if (Math.hypot(x - X, y - Y) <= R) z[y * w + x] = -2;
      }
    }
    cleanup(G, type === 'atoll' || type === 'amazon' ? 2 : 4, 20);
    record('sea', G);
    return cropSea(G, W, H, 25);
  }

  const landforms = { canyon: plateauCanyon, hills: rollingHills, coast: coastline, islands: archipelago, fjords: iceFjords, region };
  if (typeof module !== 'undefined' && module.exports) module.exports = landforms;
  else root.TerrainLandforms = landforms;
})(typeof globalThis !== 'undefined' ? globalThis : this);
