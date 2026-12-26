// Realistic terrain/relief generator. Pure JavaScript, deterministic, zero dependencies.
//   createRelief(seed, type, W, H, metersPerCell) -> Float32Array(W*H) in 0..1, sea level at 0.43
//   land meters = (e - 0.43) / 0.57 * 650        depth = (0.43 - e) / 0.43 * 120
// Idea: instead of drawing terrain with noise, uplift the land and let water carve it
// (stream power law, implicit solution by Braun & Willett 2013), then landslides, glaciers, or rock strata.
(function (root) {
  'use strict';
  const SEA = 0.43, TOP = 650, DEPTH = 120;
  const TYPES = ['continent', 'islands', 'pangea', 'atoll', 'fjords', 'canyon'];
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
  const R2 = Math.SQRT2, INV_R2 = 1 / R2, DD = [1, R2, 1, R2, 1, R2, 1, R2], INV_DD = [1, INV_R2, 1, INV_R2, 1, INV_R2, 1, INV_R2];
  const TAU = 6.283185307179586;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function rng(a) {
    let s = a >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Gradient noise; x, y in wavelengths. fbm roughly in -1..1
  function noise(seed) {
    const r = rng(seed), p = new Uint8Array(512), gx = new Float64Array(256), gy = new Float64Array(256);
    for (let i = 0; i < 256; i++) {
      p[i] = i;
      const a = r() * TAU;
      gx[i] = Math.cos(a);
      gy[i] = Math.sin(a);
    }
    for (let i = 255; i > 0; i--) {
      const j = (r() * (i + 1)) | 0, t = p[i];
      p[i] = p[j];
      p[j] = t;
    }
    for (let i = 0; i < 256; i++) p[i + 256] = p[i];
    const n = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
      const X = xi & 255, Y = yi & 255, a = p[X] + Y, b = p[(X + 1) & 255] + Y;
      const A = p[a & 255], B = p[b & 255], C = p[(a + 1) & 255], D = p[(b + 1) & 255];
      const s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10);
      const p1 = gx[A] * u + gy[A] * v, p2 = gx[B] * (u - 1) + gy[B] * v;
      const p3 = gx[C] * u + gy[C] * (v - 1), p4 = gx[D] * (u - 1) + gy[D] * (v - 1);
      const q = p1 + (p2 - p1) * s;
      return (q + (p3 + (p4 - p3) * s - q) * t) * 1.5;
    };
    return (x, y, o) => {
      let s = 0, a = 1, m = 0;
      for (let i = 0; i < o; i++) {
        s += n(x + i * 17.3, y - i * 9.1) * a;
        m += a;
        a *= 0.5;
        x *= 2.03;
        y *= 2.03;
      }
      return (s / m) * 1.3;
    };
  }

  // ---------------------------------------------------------------- grid, water, erosion
  function makeGrid(w, h, dx) {
    const N = w * h;
    return {
      w, h, dx, N,
      z: new Float32Array(N),
      f: new Float32Array(N),
      dir: new Int32Array(N),
      acc: new Float32Array(N),
      ord: new Int32Array(N),
      base: new Uint8Array(N),
      done: new Uint8Array(N),
      hk: new Float32Array(N + 1),
      hv: new Int32Array(N + 1),
      stack: new Int32Array(N),
      ex: null,
      len: null
    };
  }

  // Irregular mesh (Cordonnier et al. 2016): each node is jittered randomly inside its cell so rivers and ridges
  // do not align to the grid. ex[i*8+d] = 1 / true distance, in cells, to neighbor d
  function jitterMesh(G, seed, amount) {
    const { w, h, N } = G, r = rng(seed);
    const jx = new Float32Array(N), jy = new Float32Array(N), e = new Float32Array(N * 8);
    for (let i = 0; i < N; i++) {
      jx[i] = (r() - 0.5) * amount;
      jy[i] = (r() - 0.5) * amount;
    }
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x, i8 = i * 8, jxi = jx[i], jyi = jy[i];
        for (let d = 0; d < 8; d++) {
          const m = i + DY[d] * w + DX[d];
          const a = DX[d] + jx[m] - jxi, b = DY[d] + jy[m] - jyi;
          e[i8 + d] = 1 / Math.max(0.45, Math.sqrt(a * a + b * b));
        }
      }
    }
    G.ex = e;
    G.len = new Float32Array(N).fill(1);
  }

  // Pit filling (Barnes 2014: priority queue plus FIFO queue for depressions) and steepest descent flow routing.
  function flow(G) {
    const { w, h, N, z, f, dir, acc, ord, base, done, hk, hv, stack } = G;
    const w1 = w - 1, h1 = h - 1, Nw = N - w;
    let n = 0, k = 0;
    done.fill(0);
    const push = (v, q) => {
      let i = n++;
      while (i) {
        const p = (i - 1) >> 1;
        if (hk[p] <= q) break;
        hk[i] = hk[p];
        hv[i] = hv[p];
        i = p;
      }
      hk[i] = q;
      hv[i] = v;
    };
    for (let i = 0; i < N; i++) {
      const x = i % w;
      if (base[i] || x === 0 || x === w1 || i < w || i >= Nw) {
        done[i] = 1;
        f[i] = z[i];
        dir[i] = -1;
      }
    }
    // Only base cells touching land enter the priority queue; the rest are pushed straight to ord
    for (let i = 0; i < N; i++) {
      if (!done[i]) continue;
      const x = i % w, y = (i / w) | 0;
      let touches = false;
      for (let d = 0; d < 8 && !touches; d++) {
        const nx = x + DX[d], ny = y + DY[d];
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && !done[ny * w + nx]) touches = true;
      }
      if (touches) push(i, f[i]);
      else ord[k++] = i;
    }
    let ps = 0, pt = 0;
    while (n || ps < pt) {
      let c;
      if (ps < pt && (!n || f[stack[ps]] <= hk[0])) {
        c = stack[ps++];
        if (ps === pt) ps = pt = 0;
      } else {
        c = hv[0];
        const q = hk[--n], v = hv[n];
        let i = 0;
        for (;;) {
          let a = 2 * i + 1;
          if (a >= n) break;
          if (a + 1 < n && hk[a + 1] < hk[a]) a++;
          if (hk[a] >= q) break;
          hk[i] = hk[a];
          hv[i] = hv[a];
          i = a;
        }
        hk[i] = q;
        hv[i] = v;
      }
      ord[k++] = c;
      const x = c % w, y = (c / w) | 0, fc = f[c], fcEps = fc + 0.002;
      for (let d = 0; d < 8; d++) {
        const nx = x + DX[d], ny = y + DY[d];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const m = ny * w + nx;
        if (done[m]) continue;
        done[m] = 1;
        if (z[m] <= fcEps) {
          f[m] = fcEps;
          stack[pt++] = m;
        } else {
          f[m] = z[m];
          push(m, z[m]);
        }
      }
    }
    const e = G.ex, len = G.len;
    for (let j = 0; j < N; j++) {
      const i = ord[j];
      acc[i] = 1;
      const x = i % w;
      if (dir[i] === -1 && (base[i] || x === 0 || x === w1 || i < w || i >= Nw)) continue;
      let bestSlope = 0, bestNbr = -1;
      const fi = f[i], i8 = i * 8;
      for (let d = 0; d < 8; d++) {
        const m = i + DY[d] * w + DX[d];
        const q = e ? e[i8 + d] : INV_DD[d];
        const s = (fi - f[m]) * q;
        if (s > bestSlope) {
          bestSlope = s;
          bestNbr = m;
          if (e) len[i] = 1 / q;
        }
      }
      dir[i] = bestNbr;
    }
    for (let j = N - 1; j >= 0; j--) {
      const i = ord[j], r = dir[i];
      if (r >= 0) acc[r] += acc[i];
    }
  }

  // Optional phase recorder (createRelief.record): receives phase name and grid, never mutates the map
  let recorder = null, rock_ = null;
  const keepRock = (G, K) => { rock_ = { k: Float32Array.from(K), w: G.w, h: G.h, dx: G.dx }; };

  // Folds: tilted hard and soft strata in long bands (Apennines, Appalachians). Each seed has its own: sometimes very strong, sometimes absent
  function strata(seed, LY) {
    const r = rng(seed * 29 + 3), n = noise(seed + 401), a = r() * 3.14;
    const c = Math.cos(a), s = Math.sin(a), f = r() < 0.5 ? 0.3 + 0.55 * r() : 0;
    const l = LY * (0.09 + 0.13 * r()), l2 = l * (0.52 + 0.2 * r()), zone = r() * 90;
    if (!f) return () => 1;
    const inv3L = 1 / (l * 3), inv08LY = 1 / (LY * 0.8), tauOverL = TAU / l, tauOverL2 = TAU / l2;
    return (x, y) => {
      const q = (x * c + y * s) + l * 0.9 * n(x * inv3L, y * inv3L, 3);
      const m = smooth(-0.35, 0.35, n(x * inv08LY + zone, y * inv08LY, 2));
      return Math.exp(f * m * (0.75 * Math.sin(q * tauOverL) + 0.55 * Math.sin(q * tauOverL2 + zone)));
    };
  }

  // Discharge exponent: real rivers (slope vs upstream area) sit between 0.27 and 0.45; FE keeps strength equal at 0.4 km2
  let EXP = 0.45, FE = 1;
  const setExponent = v => { EXP = v; FE = Math.pow(4e5, 0.45 - v); };

  // One step: uplift + river incision (E = K A^EXP S), solved from mouth upstream. A0: hillslope area below which no stream exists.
  function erode(G, dt, U, K, A0, threshold) {
    flow(G);
    const { w, dx, N, z, f, dir, acc, ord, base, ex, len } = G;
    const a1 = dx * dx, dtFE = dt * FE, invDx = 1 / dx;
    for (let j = 0; j < N; j++) {
      const i = ord[j], r = dir[i];
      if (base[i] || r < 0) continue;
      if (z[i] < f[i]) z[i] = f[i]; // basins fill with sediment
      const A = acc[i] * a1;
      let k = K[i];
      if (threshold) k *= smooth(threshold * 0.6, threshold * 1.4, A);
      const d = Math.abs(r - i);
      const stepDist = ex ? len[i] : (d === 1 || d === w ? 1 : R2);
      const F = k * dtFE * Math.pow(A + A0, EXP) * invDx / stepDist;
      const v = (z[i] + dt * U[i] + F * z[r]) / (1 + F);
      z[i] = v > z[r] ? v : z[r] + 0.002;
    }
    if (recorder) recorder('erosion', G);
  }

  // Landslides: no slope rises steeper than s (tangent) from its neighbors. s may vary per cell
  function landslides(G, s, passes) {
    const { w, h, dx, z } = G, a = dx, b = dx * R2, isArr = typeof s !== 'number';
    for (let g = 0; g < passes; g++) {
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const i = row + x, q = isArr ? s[i] : s, qa = q * a, qb = q * b;
          let v = z[i];
          if (x && z[i - 1] + qa < v) v = z[i - 1] + qa;
          if (y) {
            if (z[i - w] + qa < v) v = z[i - w] + qa;
            if (x && z[i - w - 1] + qb < v) v = z[i - w - 1] + qb;
            if (x < w - 1 && z[i - w + 1] + qb < v) v = z[i - w + 1] + qb;
          }
          z[i] = v;
        }
      }
      for (let y = h - 1; y >= 0; y--) {
        const row = y * w;
        for (let x = w - 1; x >= 0; x--) {
          const i = row + x, q = isArr ? s[i] : s, qa = q * a, qb = q * b;
          let v = z[i];
          if (x < w - 1 && z[i + 1] + qa < v) v = z[i + 1] + qa;
          if (y < h - 1) {
            if (z[i + w] + qa < v) v = z[i + w] + qa;
            if (x && z[i + w - 1] + qb < v) v = z[i + w - 1] + qb;
            if (x < w - 1 && z[i + w + 1] + qb < v) v = z[i + w + 1] + qb;
          }
          z[i] = v;
        }
      }
    }
  }

  // Soil creep: rounds ridges and valley bottoms
  function smoothTerrain(G, k, passes) {
    const { w, h, z, base } = G, t = new Float32Array(G.N);
    for (let g = 0; g < passes; g++) {
      t.set(z);
      for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        for (let x = 1; x < w - 1; x++) {
          const i = row + x;
          if (base[i]) continue;
          z[i] = t[i] + k * (
            (t[i - 1] + t[i + 1] + t[i - w] + t[i + w]) * 0.2 +
            (t[i - w - 1] + t[i - w + 1] + t[i + w - 1] + t[i + w + 1]) * 0.05 - t[i]
          );
        }
      }
    }
  }

  // Chamfer distance transform
  function distance(src, w, h, dx) {
    const N = w * h, d = new Float32Array(N);
    for (let i = 0; i < N; i++) d[i] = src[i] ? 0 : 1e9;
    const a = dx, b = dx * R2;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        let v = d[i];
        if (x && d[i - 1] + a < v) v = d[i - 1] + a;
        if (y) {
          if (d[i - w] + a < v) v = d[i - w] + a;
          if (x && d[i - w - 1] + b < v) v = d[i - w - 1] + b;
          if (x < w - 1 && d[i - w + 1] + b < v) v = d[i - w + 1] + b;
        }
        d[i] = v;
      }
    }
    for (let y = h - 1; y >= 0; y--) {
      const row = y * w;
      for (let x = w - 1; x >= 0; x--) {
        const i = row + x;
        let v = d[i];
        if (x < w - 1 && d[i + 1] + a < v) v = d[i + 1] + a;
        if (y < h - 1) {
          if (d[i + w] + a < v) v = d[i + w] + a;
          if (x && d[i + w - 1] + b < v) v = d[i + w - 1] + b;
          if (x < w - 1 && d[i + w + 1] + b < v) v = d[i + w + 1] + b;
        }
        d[i] = v;
      }
    }
    return d;
  }

  // Widen valley floors: around each channel cell the terrain cannot sit above a trough of radius r and given profile
  // Curved valley floor: narrow and sloping up toward flanks, with no flat strips. l = valley width in meters
  const cradle = (i, z, l) => ({ i, z: z + 0.3, r: l * 1.1, w: l * 0.5, t: 7, p: 2 });

  function carve(G, cells) {
    const { w, h, dx, z } = G, dx2 = dx * dx;
    for (let idx = 0; idx < cells.length; idx++) {
      const c = cells[idx], R = Math.ceil(c.r / dx), r2 = c.r * c.r;
      const x0 = c.i % w, y0 = (c.i / w) | 0;
      const yMin = Math.max(0, y0 - R), yMax = Math.min(h - 1, y0 + R);
      const xMin = Math.max(0, x0 - R), xMax = Math.min(w - 1, x0 + R);
      const invW2 = c.p === 2 ? c.t / (c.w * c.w) : 0;
      for (let y = yMin; y <= yMax; y++) {
        const dy = y - y0, dy2 = dy * dy, row = y * w;
        for (let x = xMin; x <= xMax; x++) {
          const dx_ = x - x0, d2 = (dx_ * dx_ + dy2) * dx2;
          if (d2 > r2) continue;
          const i = row + x;
          const v = c.z + (c.p === 2 ? d2 * invW2 : c.t * Math.sqrt(d2));
          if (v < z[i]) z[i] = v;
        }
      }
    }
  }

  // Resample map onto a finer grid (Catmull-Rom)
  function resample(G, w, h, dx) {
    const Q = makeGrid(w, h, dx), z = G.z, gw = G.w, gh = G.h;
    const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    const sx = (gw - 1) / (w - 1), sy = (gh - 1) / (h - 1);
    for (let y = 0; y < h; y++) {
      const gy = y * sy, yi = Math.min(gh - 2, gy | 0), v = gy - yi;
      const r0 = clamp(yi - 1, 0, gh - 1) * gw, r1 = yi * gw;
      const r2 = clamp(yi + 1, 0, gh - 1) * gw, r3 = clamp(yi + 2, 0, gh - 1) * gw;
      const outRow = y * w;
      for (let x = 0; x < w; x++) {
        const gx = x * sx, xi = Math.min(gw - 2, gx | 0), u = gx - xi;
        const x0 = xi > 0 ? xi - 1 : 0, x1 = xi, x2 = xi + 1, x3 = xi + 2 < gw ? xi + 2 : gw - 1;
        Q.z[outRow + x] = cr(
          cr(z[r0 + x0], z[r0 + x1], z[r0 + x2], z[r0 + x3], u),
          cr(z[r1 + x0], z[r1 + x1], z[r1 + x2], z[r1 + x3], u),
          cr(z[r2 + x0], z[r2 + x1], z[r2 + x2], z[r2 + x3], u),
          cr(z[r3 + x0], z[r3 + x1], z[r3 + x2], z[r3 + x3], u),
          v
        );
      }
    }
    return Q;
  }

  // ---------------------------------------------------------------- plan/layout for each map type
  // land(x, y): "land affinity" (sea takes the lowest values); uplift(x, y): relative uplift; meters, origin at center
  const ELEV = { continent: [280, 410, 540], pangea: [270, 400, 530], fjords: [420, 560, 640], islands: [260, 380, 500], canyon: [340, 420, 480], atoll: [140, 230, 320] };
  function plan(seed, type, LX, LY, opts) {
    const r = rng(seed * 31 + TYPES.indexOf(type) * 7919 + 5);
    const nW = noise(seed + 11), nA = noise(seed + 97), nB = noise(seed + 53), nK = noise(seed + 211);
    const km = LX / 1000, sz = km < 7.5 ? 0 : km < 12.5 ? 1 : 2, F = sz ? 4 : 3, small = sz === 0;
    const P = { r, F, sz, nW, nA, nB, nK, drown: 14, elev: ELEV[type][sz] * (0.92 + r() * 0.13), A0: 1.1e4, cut: 0.56, sites: null };
    P.elev = Math.min(P.elev, 648);
    const gr = opts.large || 0;
    P.gr = gr;
    if (gr) {
      P.A0 = gr === 1 ? 900 : 300;
      P.cut = 0.62;
      P.elev = gr === 1 ? 480 : 260;
    } // 100 m or 1 km cells: the hillslope is smaller than a cell, only the valley network remains
    P.landQ = { continent: 0.47, islands: small ? 0.42 : 0.30, pangea: 0.64, atoll: small ? 0.42 : 0.26, fjords: 0.50, canyon: 0.78 }[type];
    const edge = (x, y) => Math.min(LX * 0.5 - Math.abs(x), LY * 0.5 - Math.abs(y)) / LY; // distance from border in map heights
    const w1 = LY * 0.55, am = LY * 0.11;
    const warp = (x, y) => [
      x + am * nW(x / w1 + 3.1, y / w1, 3) + am * 0.22 * nW(x / 700, y / 700 + 8, 3),
      y + am * nW(x / w1 - 7.7, y / w1 + 5.2, 3) + am * 0.22 * nW(x / 700 + 5, y / 700, 3)
    ];
    const border = (x, y) => -3 * (1 - smooth(0.012, 0.034, edge(x, y)));
    // mountain ranges: curved polylines crossing the landmass
    const ranges = [];
    const addRange = (ang, off, weight, width) => {
      ranges.push({ c: Math.cos(ang), s: Math.sin(ang), off, weight, width, b: (r() - 0.5) * 0.5 });
    };
    const onRange = (x, y) => {
      let u = 0;
      for (const k of ranges) {
        const a = x * k.c + y * k.s;
        const q = -x * k.s + y * k.c - k.off - k.b * a * a / LY - LY * 0.06 * nA(a / (LY * 0.35) + k.off, 2.2, 2);
        u += k.weight * Math.exp(-q * q / (k.width * k.width)) * (0.8 + 0.45 * nB(a / 1500, k.off / 900, 2));
      }
      return u;
    };

    if (type === 'continent' || type === 'pangea' || type === 'fjords') {
      const pg = type === 'pangea', e = pg ? 2.6 : 2.3, aC = pg ? 0.5 : 0.36;
      const sx = (r() - 0.5) * 0.16, sy = (r() - 0.5) * 0.12, basins = [];
      if (type === 'pangea' && !opts.noLakes) {
        for (let i = 0; i < (small ? 1 : 2); i++) basins.push([(r() - 0.5) * LX * 0.5, (r() - 0.5) * LY * 0.45, LY * (0.09 + r() * 0.06)]);
      }
      P.land = (x, y) => {
        const [a, b] = warp(x, y), u = a / LX * 2 - sx, v = b / LY * 2 - sy;
        let t = 1 - Math.pow(Math.pow(Math.abs(u), e) + Math.pow(Math.abs(v), e), 1 / e) + aC * nA(x / (LY * 0.6), y / (LY * 0.6), 4);
        for (const c of basins) t -= 1.1 * Math.exp(-((a - c[0]) ** 2 + (b - c[1]) ** 2) / (c[2] * c[2]));
        if (pg) t -= 0.9 * Math.pow(1 - smooth(0, 0.17, edge(x, y)), 2) * (1 + nB(x / 1300, y / 1300, 3));
        return t + border(x, y);
      };
      const a0 = (r() < 0.5 ? 1 : -1) * (0.15 + r() * 0.55);
      if (type === 'fjords') {
        P.drown = 60; P.A0 = 2.2e4; P.cut = 1.05;
        const land0 = P.land, arms = P.arms = [], n = small ? 3 : sz === 1 ? 5 : 7, dir = r() * 3.14;
        // fjord arms: enter from the sea nearly parallel (rock fractures), then continue as glacial valleys
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5 + (r() - 0.5) * 0.5) / n * TAU + dir;
          const x0 = Math.cos(t) * LX * 0.5, y0 = Math.sin(t) * LY * 0.5;
          const L = LY * (0.42 + r() * 0.3), w = Math.min(330, LY * 0.045) * (0.75 + r() * 0.6);
          const g = Math.atan2(-y0, -x0) + (r() - 0.5) * 1.1, pts = [];
          let x = x0, y = y0;
          for (let s = 0; s < L * 1.75; s += 50) {
            const a = g + 0.75 * nK(s / 1700, k * 5.3 + 2, 2);
            x += Math.cos(a) * 50; y += Math.sin(a) * 50;
            if (s > L * 0.6 && arms.some(b => b.pts.some(p => Math.hypot(p[0] - x, p[1] - y) < LY * 0.1))) break;
            pts.push([x, y, s / L]);
          }
          arms.push({ pts, w });
        }
        const nearest = (x, y) => {
          let m = 9;
          for (const b of arms) {
            for (let j = 0; j < b.pts.length; j += 2) {
              const p = b.pts[j];
              if (p[2] > 1) break;
              const w = b.w * (1.15 - 0.6 * p[2]), dx = x - p[0], dy = y - p[1], q = dx * dx + dy * dy;
              if (q < 9 * w * w) m = Math.min(m, Math.sqrt(q) / w);
            }
          }
          return m;
        };
        P.land = (x, y) => {
          const m = nearest(x + 90 * nA(x / 600, y / 600, 2), y + 90 * nA(x / 600 + 9, y / 600, 2));
          const t = land0(x, y) + 0.1;
          return m < 1 ? Math.min(t, -1 + m * 0.2) : Math.min(t, 0.2 + (m - 1) * 0.6);
        };
        addRange(a0, (r() - 0.5) * LY * 0.2, 0.7, LY * 0.3);
        P.uplift = (x, y) => 0.4 + onRange(x, y) + 0.3 * nB(x / 1700, y / 1700, 3);
      } else {
        addRange(a0, (r() - 0.5) * LY * 0.3, 1.2, LY * 0.13);
        if (type === 'pangea') addRange(a0 + (r() < 0.5 ? 1 : -1) * (0.7 + r() * 0.6), (r() - 0.5) * LX * 0.35, 0.9, LY * 0.11);
        else addRange(a0 + (r() - 0.5) * 0.5, (r() < 0.5 ? 1 : -1) * LY * 0.3, 0.45, LY * 0.09);
        if (gr) {
          const n = gr === 1 ? 3 : 4;
          for (let i = 0; i < n; i++) addRange(a0 + (r() - 0.5) * (gr === 1 ? 0.5 : 1.6), (r() - 0.5) * LY * 0.9, 0.5 + r() * 0.6, LY * (0.045 + r() * 0.05));
        }
        P.uplift = gr
          ? (x, y) => (gr === 1 ? 0.16 : 0.05) + onRange(x, y) * 0.9 + (gr === 1 ? 0.34 : 0.3) * smooth(-0.1, 0.7, nB(x / (gr === 1 ? 2300 : 1500), y / (gr === 1 ? 2300 : 1500), 4))
          : (x, y) => 0.36 + onRange(x, y) * 0.9 + 0.32 * smooth(-0.3, 0.6, nB(x / 2300, y / 2300, 2));
      }
    } else if (type === 'islands' && opts.word) {
      // test: a word in the sea, each letter an island with its own ridge
      const a = [0, 0], b = [1, 0], c = [0, 1], d = [1, 1], e = [0, 0.5], f = [1, 0.5], g = [0.5, 0], h = [0.5, 1];
      const LET = {
        A: [[c, g, d], [[0.21, 0.64], [0.79, 0.64]]], B: [[c, a, [0.8, 0.02], [0.9, 0.25], [0.7, 0.48], e], [[0.7, 0.48], [1, 0.72], [0.85, 0.98], c]],
        C: [[[1, 0.08], g, [0, 0.25], [0, 0.75], h, [1, 0.92]]], D: [[a, c, [0.6, 1], [1, 0.7], [1, 0.3], [0.6, 0], a]],
        E: [[b, a, c, d], [e, [0.8, 0.5]]], F: [[b, a, c], [e, [0.8, 0.5]]],
        G: [[[1, 0.08], g, [0, 0.25], [0, 0.75], h, [1, 0.85], [1, 0.55], [0.6, 0.55]]], H: [[a, c], [b, d], [e, f]],
        I: [[g, h]], J: [[b, [1, 0.75], h, [0, 0.8]]], K: [[a, c], [b, e, d]], L: [[a, c, d]],
        M: [[c, a, [0.5, 0.55], b, d]], N: [[c, a, d, b]], O: [[g, [0, 0.25], [0, 0.75], h, [1, 0.75], [1, 0.25], g]],
        P: [[c, a, [0.8, 0], [1, 0.25], [0.8, 0.52], e]], Q: [[g, [0, 0.25], [0, 0.75], h, [1, 0.75], [1, 0.25], g], [[0.6, 0.7], d]],
        R: [[c, a, [0.8, 0], [1, 0.25], [0.8, 0.5], e], [[0.5, 0.5], d]],
        S: [[[1, 0.06], [0.3, 0], [0, 0.22], [0.3, 0.47], [0.7, 0.53], [1, 0.78], [0.7, 1], [0, 0.94]]],
        T: [[a, b], [g, h]], U: [[a, [0, 0.75], h, [1, 0.75], b]], V: [[a, h, b]], W: [[a, [0.25, 1], [0.5, 0.45], [0.75, 1], b]],
        X: [[a, d], [b, c]], Y: [[a, [0.5, 0.5], b], [[0.5, 0.5], h]], Z: [[a, b, c, d]]
      };
      const text = [...opts.word.toUpperCase()].filter(ch => LET[ch]).slice(0, 12);
      if (!text.length) text.push('A');
      const widths = text.map(ch => (ch === 'I' ? 0.3 : ch === 'M' || ch === 'W' ? 1.15 : 1));
      const tot = widths.reduce((ac, v) => ac + v, 0), gap = LX * 0.058;
      const un = (LX * 0.9 - gap * (text.length - 1)) / tot, alt = LY * 0.6, seg = [], hw = un * 0.165;
      let x0 = -LX * 0.45;
      text.forEach((ch, k) => {
        const l = widths[k] * un;
        for (const tr of LET[ch]) {
          for (let j = 1; j < tr.length; j++) {
            const q = v => (ch === 'I' ? x0 + l / 2 : x0 + hw + v * (l - 2 * hw));
            seg.push([q(tr[j - 1][0]), (tr[j - 1][1] - 0.5) * alt, q(tr[j][0]), (tr[j][1] - 0.5) * alt]);
          }
        }
        x0 += l + gap;
      });
      const distSeg = (x, y) => {
        let m = 1e9;
        for (const s of seg) {
          const a = s[2] - s[0], b = s[3] - s[1], u = clamp(((x - s[0]) * a + (y - s[1]) * b) / (a * a + b * b), 0, 1);
          m = Math.min(m, Math.hypot(x - s[0] - u * a, y - s[1] - u * b));
        }
        return m;
      };
      P.land = (x, y) => 1 - distSeg(x + 60 * nW(x / 900, y / 900, 2), y + 60 * nW(x / 900 + 7, y / 900, 2)) / (hw * 1.16) + 0.26 * nA(x / 650, y / 650, 4);
      P.uplift = (x, y) => {
        const d = distSeg(x + 110 * nB(x / 700, y / 700, 2), y + 110 * nB(x / 700 + 5, y / 700, 2)) / hw;
        return 0.35 + 1.5 * Math.exp(-d * d * 7) * (0.75 + 0.5 * nK(x / 900, y / 900, 2));
      };
      P.sites = []; P.drown = 8; P.cut = 0.85; P.A0 = 6e3;
      P.elev = gr ? (gr === 1 ? 480 : 260) : Math.min(330, hw * 0.78);
      let n = 0;
      for (let j = 0; j < 160; j++) for (let i = 0; i < 240; i++) if (P.land((i / 239 - 0.5) * LX, (j / 159 - 0.5) * LY) > 0) n++;
      P.landQ = n / 38400;
    } else if (type === 'islands') {
      const is = []; let g = 0; const asp = LX / LY;
      const px = (x, y) => [(x - 0.5) * LX, (y - 0.5) * LY];
      while (is.length < F && g++ < 4000) {
        const x = 0.17 + r() * 0.66, y = 0.255 + r() * 0.49, lim = 0.62 - g * 0.0001;
        if (is.every(s => Math.hypot((s.u - x) * asp, s.v - y) > lim)) is.push({ u: x, v: y, r: LY * (small ? 0.25 : 0.225) * (0.92 + r() * 0.2), q: is.length ? 0.55 + r() * 0.35 : 1, big: 1 });
      }
      const k = 5 + ((r() * 5) | 0);
      for (g = 0; g < 200 && is.length < F + k; g++) {
        const x = 0.08 + r() * 0.84, y = 0.1 + r() * 0.8, q = LY * (0.03 + r() * 0.055);
        if (is.every(s => Math.hypot((s.u - x) * LX, (s.v - y) * LY) > s.r * 0.95 + q)) is.push({ u: x, v: y, r: q, q: 0.12 + r() * 0.25 });
      }
      for (const s of is) {
        [s.x, s.y] = px(s.u, s.v);
        s.a = r() * 3.14; s.e = 1 + r() * 0.45; s.g = 1 + r() * 4;
        s.c = Math.cos(s.a); s.s = Math.sin(s.a); s.se = Math.sqrt(s.e);
      }
      P.islands = is; P.drown = 22; P.cut = 0.66; P.A0 = gr ? 900 : 1.1e4;
      const here = (x, y) => {
        let best = -9, w = null;
        for (const s of is) {
          const dx = x - s.x, dy = y - s.y, a = (dx * s.c + dy * s.s) / s.e, c = (-dx * s.s + dy * s.c) * s.se;
          const t = Math.atan2(c, a);
          const rr = s.r * (1 + 0.2 * nA(Math.cos(t) * s.g * 0.5 + s.u * 40, Math.sin(t) * s.g * 0.5 + s.v * 40, 3));
          const v = (1 - Math.hypot(a, c) / rr) * Math.min(1, s.r / (LY * 0.12));
          if (v > best) { best = v; w = s; }
        }
        return [best, w];
      };
      P.land = (x, y) => { const [a, b] = warp(x, y); return here(lerp(x, a, 0.5), lerp(y, b, 0.5))[0] + border(x, y); };
      if (gr) P.elev = gr === 1 ? 480 : 260;
      P.uplift = (x, y) => {
        const [a, b] = warp(x, y), [v, s] = here(lerp(x, a, 0.5), lerp(y, b, 0.5));
        return s.q * (0.3 + 1.5 * smooth(0, 1, Math.max(0, v))) * (1 + 0.35 * nB(x / 1300, y / 1300, 2));
      };
      // airfield sits on the low flank of each main island, facing the map center
      P.sites = is.slice(0, F).map(s => { const t = Math.atan2(-s.y, -s.x) + (r() - 0.5) * 1.6; return [s.x + Math.cos(t) * s.r * 0.55, s.y + Math.sin(t) * s.r * 0.55]; });
      P.volcanoes = is.slice(0, F).filter(() => r() < 0.45);
    } else if (type === 'atoll') {
      const ax = LX * 0.355, ay = LY * 0.335, passes = F + (r() < 0.5 ? 0 : 1), t0 = r() * TAU;
      P.ring = (x, y) => {
        const t = Math.atan2(y / ay, x / ax), c = Math.cos(t), s = Math.sin(t);
        const k = 1 + 0.1 * nA(c * 0.9 + 4, s * 0.9, 2), R = Math.hypot(ax * c, ay * s) * k;
        return [Math.hypot(x, y) - R, t];
      };
      const vx = (r() - 0.5) * LX * 0.12, vy = (r() - 0.5) * LY * 0.1, vr = LY * (small ? 0.1 : 0.13) * (0.8 + r() * 0.5);
      P.core = r() < 0.75 ? [vx, vy, vr] : null;
      P.land = (x, y) => {
        const [d, t] = P.ring(x, y);
        let w = 1 + 0.45 * nB(Math.cos(t) * 1.3, Math.sin(t) * 1.3 + 7, 2);
        for (let k = 0; k < passes; k++) {
          const q = Math.abs(((t - t0 - k * TAU / passes) % TAU + 9.4248) % TAU - 3.1416);
          w -= 2.4 * Math.exp(-((q * LY * 0.42 / (LY * 0.05 + 120)) ** 2));
        }
        let v = w - Math.abs(d) / (LY * 0.075) + 0.16 * nW(x / 600, y / 600, 3);
        if (P.core) {
          const q = Math.hypot(x - vx, y - vy), a = Math.atan2(y - vy, x - vx);
          v = Math.max(v, (1 - q / vr) * 1.4 + 0.55 * nW(Math.cos(a) * 1.5, Math.sin(a) * 1.5 + 3, 3) + 0.4);
        }
        return v + border(x, y);
      };
      P.sites = [];
      for (let k = 0; k < F; k++) {
        const t = t0 + (Math.floor(k * passes / F) + 0.5) * TAU / passes;
        let lo = 0, hi = LX;
        for (let i = 0; i < 40; i++) {
          const m = (lo + hi) / 2;
          if (P.ring(Math.cos(t) * ax / LY * m, Math.sin(t) * ay / LY * m)[0] < 0) lo = m;
          else hi = m;
        }
        P.sites.push([Math.cos(t) * ax / LY * lo, Math.sin(t) * ay / LY * lo]);
      }
      P.uplift = () => 0;
    } else {
      // canyon: nearly rectangular plateau carved by a meandering river
      P.land = (x, y) => {
        const [a, b] = warp(x, y), q = LY * 0.5;
        const m = Math.min(LX * 0.5 - Math.abs(lerp(x, a, 0.55)), LY * 0.5 - Math.abs(lerp(y, b, 0.55))) / q;
        return Math.min(m, 0.3) - 0.75 * Math.max(0, nA(x / (LY * 0.55), y / (LY * 0.55), 3)) + 0.13 * nB(x / 1100, y / 1100, 4) + border(x, y);
      };
      P.uplift = () => 0; P.drown = 12;
      // path: direction oscillates (sine-generated curve) so meanders can fold back
      const dirSign = r() < 0.5 ? 1 : -1, step = 25, lam = 1500 + 900 * r(), pts = [];
      let x = -dirSign * LX * 0.36, y = (r() - 0.5) * LY * 0.3, s = 0;
      const y1 = (r() - 0.5) * LY * 0.4, f0 = r() * 6;
      while (pts.length < 6000 && Math.abs(x) < LX * 0.52 && Math.abs(y) < LY * 0.52) {
        pts.push([x, y]);
        const aim = Math.atan2(clamp((y1 - y) * 1.2, -LY * 0.3, LY * 0.3), LX * 0.28);
        const am2 = 1.15 + 0.5 * nA(s / 3000, 1.5, 2);
        const a = aim + am2 * Math.sin(TAU * s / lam + f0 + 1.3 * nB(s / 2600, 9.5, 2)) + 0.35 * nB(s / 500, 4, 2);
        x += dirSign * Math.cos(a) * step;
        y += Math.sin(a) * step;
        s += step;
      }
      P.river = pts;
    }
    return P;
  }

  // ---------------------------------------------------------------- flat airfield pads
  const SITE = { L: 1050, B: 390 };
  function chooseSites(P, G, dSea, LX, LY) {
    // F mutually distant points inside the landmass
    const { w, h } = G, c = [], min = Math.min(600, LY * 0.13);
    for (let y = 2; y < h - 2; y++) {
      for (let x = 2; x < w - 2; x++) {
        const d = dSea[y * w + x];
        if (d > min * (P.river ? 1.35 : 1) && d < min * (P.river ? 9 : 1.9)) {
          const px = (x / (w - 1) - 0.5) * LX, py = (y / (h - 1) - 0.5) * LY;
          if (!(P.river && P.river.some((p, k) => k % 6 === 0 && Math.hypot(p[0] - px, p[1] - py) < LY * 0.13))) c.push([px, py]);
        }
      }
    }
    if (!c.length) return [[0, 0]];
    let best = null, bv = -1;
    for (let t = 0; t < 40; t++) {
      const s = [c[(P.r() * c.length) | 0]];
      for (let k = 1; k < P.F; k++) {
        let q = null, v = -1;
        for (let j = 0; j < 160; j++) {
          const p = c[(P.r() * c.length) | 0];
          let d = 1e9;
          for (let m = 0; m < s.length; m++) {
            const dd = Math.hypot(s[m][0] - p[0], s[m][1] - p[1]);
            if (dd < d) d = dd;
          }
          if (d > v) { v = d; q = p; }
        }
        s.push(q);
      }
      let m = 1e9;
      for (let i = 0; i < s.length; i++) for (let j = 0; j < i; j++) m = Math.min(m, Math.hypot(s[i][0] - s[j][0], s[i][1] - s[j][1]));
      if (m > bv) { bv = m; best = s; }
    }
    return best;
  }

  // Find the spot near the target point requiring the least earthwork and shape it into an alluvial terrace:
  // gentle crown, slight slope, and a natural ditch around it to divert streams.
  function terrace(G, P, c, others, LX, LY, minDist = 0.24, radius = 0.16) {
    const { w, h, dx, z } = G, X = (c[0] / LX + 0.5) * (w - 1), Y = (c[1] / LY + 0.5) * (h - 1);
    const hl = SITE.L / 2 / dx + 1.5, hb = SITE.B / 2 / dx + 1.5;
    let best = null, bv = Infinity;
    const test = (X0, Y0, k, step) => {
      const ux = Math.cos(k * Math.PI / 8), uy = Math.sin(k * Math.PI / 8);
      let n = 0, s = 0, sa = 0, saa = 0, sb = 0, sbb = 0, sea = 0, lo = 1e9, hi = -1e9;
      for (let a = -hl; a <= hl; a += step) {
        for (let b = -hb; b <= hb; b += step) {
          const x = Math.round(X0 + ux * a - uy * b), y = Math.round(Y0 + uy * a + ux * b);
          if (x < 9 || y < 9 || x >= w - 9 || y >= h - 9) return null;
          const v = z[y * w + x];
          if (v <= 1) sea++;
          n++; s += v; sa += v * a; saa += a * a; sb += v * b; sbb += b * b;
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
      return { n, m: s / n, g: sa / saa, gb: sb / sbb, sea: sea / n, d: hi - Math.max(0, lo) };
    };
    const R = Math.min(1500 * radius / 0.16, LY * radius) / dx, R2_ = R * R;
    const minCellDist = LY * minDist / dx;
    for (let oy = -R; oy <= R; oy += 3) {
      for (let ox = -R; ox <= R; ox += 3) {
        if (ox * ox + oy * oy > R2_) continue;
        const X0 = X + ox, Y0 = Y + oy;
        if (others.some(o => Math.hypot(o.X - X0, o.Y - Y0) < minCellDist)) continue;
        for (let k = 0; k < 8; k++) {
          const q = test(X0, Y0, k, 3);
          if (!q) continue;
          const v = q.d + q.sea * 900 + Math.hypot(ox, oy) / R * 25 + (P.river ? 0 : Math.max(0, q.m - 45) * 0.45);
          if (v < bv) { bv = v; best = { X: X0, Y: Y0, k, ...q }; }
        }
      }
    }
    if (!best) return null;
    best.level = Math.max(9, best.m);
    best.g = clamp(best.g, -0.4, 0.4);
    best.g = (best.g < 0 ? -1 : 1) * clamp(Math.abs(best.g), 0.1, 0.28);
    best.gb = clamp(best.gb, -0.25, 0.25);
    return best; // meters per cell along the runway
  }

  function flatten(G, P, t, lift, sites) {
    const { w, h, dx, z } = G, ux = Math.cos(t.k * Math.PI / 8), uy = Math.sin(t.k * Math.PI / 8);
    const hl = SITE.L / 2 / dx + 1.6, hb = SITE.B / 2 / dx + 1.6, R = Math.ceil(hl + 40);
    for (let y = Math.max(1, Math.floor(t.Y - R)); y <= Math.min(h - 2, t.Y + R); y++) {
      for (let x = Math.max(1, Math.floor(t.X - R)); x <= Math.min(w - 2, t.X + R); x++) {
        const px = x - t.X, py = y - t.Y, a = px * ux + py * uy, b = -px * uy + py * ux;
        const ca = clamp(a, -hl, hl), cb = clamp(b, -hb, hb), i = y * w + x;
        if (sites.some(o => {
          if (o === t) return false;
          const vx = Math.cos(o.k * Math.PI / 8), vy = Math.sin(o.k * Math.PI / 8);
          const qx = x - o.X, qy = y - o.Y;
          return Math.abs(qx * vx + qy * vy) < hl + 2.4 && Math.abs(-qx * vy + qy * vx) < hb + 2.4;
        })) continue; // do not touch another site's runway
        const d = Math.max(0, Math.hypot(a - ca, b - cb) - 1.8 - (P.sz ? 8 : 5) * Math.max(0, 0.1 + P.nK(x / 19, y / 19, 3))); // irregular rim
        const q = t.level + lift + t.g * ca + t.gb * cb - 5.5 * Math.pow(Math.abs(cb) / hb, 1.1) - 1.5 * (ca / hl) ** 4;
        const m = Math.max(2, q);
        if (d === 0) z[i] = m + 0.3 * P.nB(x / 6, y / 6, 1);
        else {
          const e = Math.min(d, 14);
          const lo = m - 1.2 - (d < 11 ? 0.022 * e * e * dx : 1e9);
          const hi = d > 22 ? 1e9 : m - 2.4 + Math.max(0, d - 2.2) ** 1.6 * dx * 0.075;
          let v = z[i];
          if (v > hi) v = hi;
          if (v < lo) v = lo;
          z[i] = v;
        }
      }
    }
  }

  // Water must route around terraces: compute flow as if they were towering walls, then carve a monotonically
  // descending bed along those paths so no stream crosses a runway.
  function divert(G, sites) {
    const { w, h, dx, z, f, dir, acc, N } = G, wall = new Uint8Array(N);
    const hl = SITE.L / 2 / dx + 1.6, hb = SITE.B / 2 / dx + 1.6, near = [];
    for (const t of sites) {
      const ux = Math.cos(t.k * Math.PI / 8), uy = Math.sin(t.k * Math.PI / 8), R = Math.ceil(hl + 12);
      for (let y = Math.max(1, Math.floor(t.Y - R)); y <= Math.min(h - 2, t.Y + R); y++) {
        for (let x = Math.max(1, Math.floor(t.X - R)); x <= Math.min(w - 2, t.X + R); x++) {
          const px = x - t.X, py = y - t.Y, a = Math.abs(px * ux + py * uy), b = Math.abs(-px * uy + py * ux), i = y * w + x;
          if (a <= hl + 0.7 && b <= hb + 0.7) wall[i] = 1;
          else if (a <= hl + 10 && b <= hb + 10) near.push(i);
        }
      }
    }
    const orig = Float32Array.from(z);
    for (let i = 0; i < N; i++) {
      if (wall[i]) z[i] += 3000;
      G.base[i] = z[i] <= 0 ? 1 : 0;
    }
    flow(G);
    const path = new Uint8Array(N);
    const starts = near.filter(i => !wall[i] && z[i] > 0 && (f[i] > z[i] + 0.05 || acc[i] * dx * dx > 4e4)).sort((a, b) => f[b] - f[a]);
    for (const s of starts) {
      let c = s, q = z[s];
      for (let n = 0; n < 3000 && c >= 0 && z[c] > 0 && !wall[c]; n++) {
        if (z[c] > q) z[c] = q;
        else q = z[c];
        if (path[c] && z[c] >= q && n > 0 && path[c] === 2) break;
        path[c] = 1;
        q = Math.max(0.3, q - 0.012);
        c = dir[c];
      }
    }
    for (let i = 0; i < N; i++) if (wall[i]) z[i] = orig[i];
  }

  function siteGood(G, t) {
    // same footprint check as the generator: no water, no stream, elevation delta <= 45
    const { w, dx, z, acc } = G, ux = Math.cos(t.k * Math.PI / 8), uy = Math.sin(t.k * Math.PI / 8);
    const hl = SITE.L / 2 / dx + 1, hb = SITE.B / 2 / dx + 1;
    let lo = 1e9, hi = -1e9, river = 0, sea = 0;
    for (let a = -hl; a <= hl; a++) {
      for (let b = -hb; b <= hb; b++) {
        const i = Math.round(t.Y + uy * a + ux * b) * w + Math.round(t.X + ux * a - uy * b), v = z[i];
        if (v <= 0) sea++;
        if (acc[i] * dx * dx > 6.5e4) river++;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    return { drop: hi - lo, river, sea, ok: !sea && !river && hi - lo <= 45 };
  }

  // ---------------------------------------------------------------- main generator
  // opts (optional): { plains: false } omits airfield flats
  // If a plain fails, retries with a different layout from the same seed (always in the same order: deterministic)
  function createRelief(seed, type, W, H, cell, opts) {
    seed = seed | 0;
    if (opts && (opts.plains === false || opts.word)) return singleAttempt(seed, type, W, H, cell, opts);
    const needed = W < 300 ? 3 : 4;
    let best = null, info = null, nb = -1;
    for (let k = 0; k < 5; k++) {
      const e = singleAttempt(k ? Math.imul(seed + k * 7919, 2654435761) >>> 1 : seed, type, W, H, cell, opts);
      const n = createRelief.last.sites.filter(s => s.ok).length;
      if (n > nb) { nb = n; best = e; info = createRelief.last; info.attempts = k + 1; }
      if (n >= needed) break;
    }
    createRelief.last = info;
    return best;
  }

  function singleAttempt(seed, type, W, H, cell, opts) {
    opts = opts || {};
    if (recorder) recorder('restart');
    seed = seed | 0;
    if (!TYPES.includes(type)) type = 'continent';
    cell = cell || 25;
    const LX = (W - 1) * cell, LY = (H - 1) * cell, P = plan(seed, type, LX, LY, opts), { r, sz } = P;
    const level = m => { const w = Math.max(8, Math.round((W - 1) / m) + 1), h = Math.max(8, Math.round((H - 1) / m) + 1); return [w, h, LX / (w - 1)]; };
    const field = (G, fn, fine) => {
      if (!fine && G.dx < cell * 1.5) {
        const Q = makeGrid(...level(2));
        Q.z = field(Q, fn);
        return resample(Q, G.w, G.h, G.dx).z;
      }
      const o = new Float32Array(G.N);
      for (let y = 0; y < G.h; y++) {
        const py = (y / (G.h - 1) - 0.5) * LY, row = y * G.w;
        for (let x = 0; x < G.w; x++) o[row + x] = fn((x / (G.w - 1) - 0.5) * LX, py);
      }
      return o;
    };
    const quantile = (a, q) => {
      const s = Float32Array.from(a).sort();
      return s[clamp(Math.floor(q * (s.length - 1)), 0, s.length - 1)];
    };

    // 1. coarse layout: sea, mountains, flat basins
    let G = makeGrid(...level(4)), T = field(G, P.land);
    const seaShare = { continent: 0.95, pangea: 0.95, fjords: 0.9, islands: 0.93, atoll: 1, canyon: 0.97 }[type];
    const thresh = quantile(T, (1 - P.landQ) * seaShare);
    const setSea = (Q, TT) => { for (let i = 0; i < Q.N; i++) Q.base[i] = TT[i] <= thresh ? 1 : 0; };
    setSea(G, T);
    if (opts.plains === false) P.sites = [];
    if (!P.sites) P.sites = chooseSites(P, G, distance(G.base, G.w, G.h, G.dx), LX, LY);
    const rs = Math.min(1000, LY * 0.15);
    const basin = (x, y) => {
      let m = 0;
      for (const s of P.sites) m = Math.max(m, Math.exp(-Math.pow(((x - s[0]) ** 2 + (y - s[1]) ** 2) / (rs * rs), 1.5)));
      return m;
    };
    // alluvial plain around each site: rises gently then steeper, like real foothills
    const plain = (x, y) => {
      let b = 1e9;
      for (const s of P.sites) {
        const d = Math.hypot(x - s[0], y - s[1]) * (1 + 0.3 * P.nB(x / 800, y / 800, 2));
        const e = Math.max(0, d - (sz ? 230 : 330));
        b = Math.min(b, 14 + d * 0.012 + e * e / (type === 'fjords' ? 1000 : sz ? 1800 : 700));
      }
      return b;
    };
    const kBasin = 0.55, uplift = (x, y) => Math.max(0.03, P.uplift(x, y)) * (1 - kBasin * basin(x, y));
    const folds = opts.plains === false ? strata(seed, LY) : () => 1;
    const rock = (x, y) => folds(x, y) * Math.exp(0.55 * P.nK(x / 2600, y / 2600, 3)) * (1 + 0.8 * basin(x, y)); // soft & hard rock

    if (type === 'atoll') G = buildAtoll();
    else if (type === 'canyon') G = buildCanyon();
    else G = buildMountains(G);
    const { z, N } = G;

    // 5. match target land fraction, seabed, airfield plateaus
    const levelSea = () => { const q = quantile(z, 1 - P.landQ); for (let i = 0; i < N; i++) z[i] -= q; };
    levelSea();
    if (type !== 'atoll' && type !== 'canyon') {
      // waves: smooth headlands and coves narrower than ~100 m
      const B = makeGrid(W, H, cell); B.z.set(z);
      smoothTerrain(B, 0.9, type === 'fjords' ? 4 : 14);
      const lim = type === 'fjords' ? 12 : 26;
      for (let i = 0; i < N; i++) z[i] = lerp(z[i], B.z[i], smooth(lim, lim * 0.25, Math.abs(z[i])));
      levelSea();
    }
    for (let i = 0; i < N; i++) G.base[i] = z[i] <= 0 ? 1 : 0;
    const sites = [];
    for (const c of P.sites) {
      const t = terrace(G, P, c, sites, LX, LY) || terrace(G, P, c, sites, LX, LY, 0.17, 0.3);
      if (t) sites.push(t);
    }
    const updateBase = () => { for (let i = 0; i < N; i++) G.base[i] = z[i] <= 0 ? 1 : 0; };
    G.ex = null; // from here use the regular grid, matching game river tracing
    for (let pass = 0; pass < 8; pass++) {
      if (pass === 3 || pass === 5) {
        for (let j = 0; j < sites.length; j++) {
          if (!sites[j].ok) {
            const v = sites[j];
            const n = terrace(G, P, [(v.X / (W - 1) - 0.5) * LX, (v.Y / (H - 1) - 0.5) * LY], sites.filter(o => o !== v).concat([{ X: v.X, Y: v.Y }]), LX, LY, 0.19, 0.42);
            if (n) sites[j] = n;
          }
        }
      }
      for (const t of sites) if (!t.ok) flatten(G, P, t, (t.lift = (t.lift || 0) + (pass ? 3 : 0)), sites);
      divert(G, sites); updateBase(); flow(G);
      for (let i = 0; i < N; i++) if (!G.base[i] && G.f[i] > z[i]) z[i] = G.f[i];
      let ok = true;
      for (const t of sites) { Object.assign(t, siteGood(G, t)); if (!t.ok) ok = false; }
      if (ok) break;
    }
    // remove tiny land specks and sea puddles; restore land fraction by shifting only the shoreline
    const cleanBlobs = (inside, minCount, fillVal) => {
      const seen = new Uint8Array(N), q = G.stack;
      for (let s = 0; s < N; s++) {
        if (seen[s] || !inside(s)) continue;
        let a = 0, b = 0; q[b++] = s; seen[s] = 1;
        while (a < b) {
          const c = q[a++], x = c % W;
          if (x && !seen[c - 1] && inside(c - 1)) { seen[c - 1] = 1; q[b++] = c - 1; }
          if (x < W - 1 && !seen[c + 1] && inside(c + 1)) { seen[c + 1] = 1; q[b++] = c + 1; }
          if (c >= W && !seen[c - W] && inside(c - W)) { seen[c - W] = 1; q[b++] = c - W; }
          if (c < N - W && !seen[c + W] && inside(c + W)) { seen[c + W] = 1; q[b++] = c + W; }
        }
        if (b < minCount) for (let j = 0; j < b; j++) z[q[j]] = fillVal;
      }
    };
    cleanBlobs(i => z[i] > 0, 14, -2);
    cleanBlobs(i => z[i] <= 0, type === 'pangea' ? 30 : 60, 2);
    let landCount = 0; for (let i = 0; i < N; i++) if (z[i] > 0) landCount++;
    let diff = Math.round(P.landQ * N) - landCount;
    const forbidden = new Uint8Array(N);
    for (const t of sites) {
      const R = SITE.L / 2 / cell + 5;
      for (let i = 0; i < N; i++) if (Math.hypot((i % W) - t.X, ((i / W) | 0) - t.Y) < R) forbidden[i] = 1;
    }
    for (let g = 0; g < 60 && Math.abs(diff) > N * 0.001; g++) {
      const up = diff > 0, shore = [];
      for (let y = 3; y < H - 3; y++) {
        for (let x = 3; x < W - 3; x++) {
          const i = y * W + x;
          if ((z[i] > 0) === up || forbidden[i]) continue;
          let n = 0;
          for (let d = 0; d < 8; d++) if ((z[i + DY[d] * W + DX[d]] > 0) === up) n++;
          if (n >= 3) shore.push([up ? -z[i] : z[i], i]);
        }
      }
      shore.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const k = Math.min(Math.abs(diff), Math.max(20, shore.length >> 2), shore.length);
      if (!k) break;
      for (let j = 0; j < k; j++) z[shore[j][1]] = up ? 2 : -2;
      diff += up ? -k : k;
    }
    // sea frame around border
    for (let i = 0; i < N; i++) {
      const x = i % W, y = (i / W) | 0;
      if ((x < 3 || y < 3 || x >= W - 3 || y >= H - 3) && z[i] > -3) z[i] = -3;
    }
    const isLand = new Uint8Array(N);
    for (let i = 0; i < N; i++) isLand[i] = z[i] > 0 ? 1 : 0;
    const dLand = distance(isLand, W, H, cell); // underwater needs no relief: smooth seabed sloping down from shore
    const bath = makeGrid(W, H, cell);
    for (let i = 0; i < N; i++) {
      if (isLand[i]) bath.base[i] = 1;
      else bath.z[i] = Math.max(-115, -1 - dLand[i] * 0.06);
    }
    smoothTerrain(bath, 0.8, 3);
    // 6. meters -> 0..1
    let mx = 0; for (let i = 0; i < N; i++) if (z[i] > mx) mx = z[i];
    const k = mx > 649 ? 649 / mx : 1, out = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      out[i] = isLand[i]
        ? Math.max(SEA + 0.0015, SEA + z[i] * k / TOP * (1 - SEA))
        : Math.min(SEA - 0.0005, SEA + bath.z[i] / DEPTH * SEA);
    }
    createRelief.last = {
      sites: sites.map(t => ({ x: Math.round(t.X), y: Math.round(t.Y), deg: t.k * 22.5, drop: +(t.drop * k).toFixed(1), river: t.river, sea: t.sea, passes: (t.lift || 0) / 3, ok: t.ok })),
      height: mx * k
    };
    return out;

    // ------------------------------------------------ mountains, islands, and fjords: uplift vs erosion
    function buildMountains(G) {
      const fj = type === 'fjords';
      const prep = (Q, s) => { T = field(Q, P.land); setSea(Q, T); jitterMesh(Q, seed + s, 0.8); return [field(Q, uplift), field(Q, rock)]; };
      let [U, K] = prep(G, 1);
      const dM = distance(G.base, G.w, G.h, G.dx), c0 = field(G, basin);
      // starting surface: broad old hills deciding where the first rivers run
      const z0 = field(G, (x, y) => 0.5 + 0.6 * P.nK(x / 1900 + 9, y / 1900, 4));
      for (let i = 0; i < G.N; i++) {
        U[i] *= 0.52; K[i] *= 0.02;
        const shore = smooth(0, fj ? 420 : 1300, dM[i]);
        G.z[i] = G.base[i] ? -P.drown : shore * (fj ? 380 + 190 * z0[i] : 240 * z0[i]) * (1 - (fj ? 0.7 : 0.9) * c0[i]) + 6 * P.nB(i * 0.37, (i % 97) * 0.21, 1);
      }
      let cap = field(G, plain);
      const clampCap = Q => { for (let i = 0; i < Q.N; i++) if (!Q.base[i] && Q.z[i] > cap[i]) Q.z[i] = cap[i]; };
      for (let s = 0; s < (fj ? 9 : 48); s++) {
        erode(G, fj ? 9 : 22, U, K, P.A0 * 1.3, 0);
        clampCap(G);
        landslides(G, P.cut * 0.8, 1);
        if (s % 6 === 5) smoothTerrain(G, 0.2, 1);
      }
      const k = (P.elev + P.drown * 0.6) / Math.max(1, quantile(G.z, 0.9995) + P.drown);
      for (let i = 0; i < G.N; i++) G.z[i] = (G.z[i] + P.drown) * k - P.drown;
      for (const m of [2, 1]) {
        G = resample(G, ...level(m));
        [U, K] = prep(G, m + 1);
        cap = field(G, plain);
        clampCap(G);
        const rough = field(G, (x, y) => P.nB(x / 170, y / 170, 2), true);
        for (let i = 0; i < G.N; i++) {
          U[i] *= 0.52 * k; K[i] *= 0.02;
          if (G.base[i]) G.z[i] = -P.drown;
          else G.z[i] = Math.max(-P.drown + 0.1, G.z[i] + rough[i] * (m === 2 ? 7 : 3));
        }
        for (let s = 0; s < (m === 2 ? (fj ? 4 : 12) : (fj ? 3 : 5)); s++) {
          erode(G, m === 2 ? 10 : 5, U, K, P.A0, 0);
          landslides(G, P.cut, 1);
        }
      }
      flow(G); keepRock(G, K);
      if (type === 'fjords') glaciers(G);
      else {
        // valley floors: big rivers plane a strip wide in proportion to discharge
        const c = [];
        for (let i = 0; i < G.N; i++) {
          const A = G.acc[i] * cell * cell;
          if (!G.base[i] && A > 4e5) {
            const q = 55 * Math.pow(A / 1e6, 0.42) * (type === 'islands' ? 0.8 : 1.5) * (P.gr ? 0.5 / P.gr : 1);
            c.push(opts.plains === false ? cradle(i, G.z[i], Math.min(q * 0.75, 200)) : { i, z: G.z[i] + 0.3, r: Math.min(q, 330), t: 0.025, p: 1 });
          }
        }
        carve(G, c);
      }
      if (P.volcanoes) {
        // young volcanoes: lightly incised cone and crater
        for (const v of P.volcanoes) {
          const q = P.elev * v.q * 0.8, rc = v.r * 0.13;
          for (let i = 0; i < G.N; i++) {
            if (G.base[i]) continue;
            const x = (i % G.w) * cell - LX / 2 - v.x, y = ((i / G.w) | 0) * cell - LY / 2 - v.y, d = Math.hypot(x, y);
            if (d > v.r) continue;
            const cone = q * Math.pow(Math.max(0, 1 - d / (v.r * 0.95)), 1.45) - (d < rc ? (rc - d) * 0.5 : 0);
            const t = 0.75 * smooth(v.r * 0.75, v.r * 0.3, d);
            G.z[i] = lerp(G.z[i], Math.max(cone, 0), t * (1 - basin(x + v.x, y + v.y)));
          }
        }
      }
      landslides(G, P.cut, 2);
      smoothTerrain(G, P.gr ? 0.3 : 0.5, P.gr || fj ? 1 : 3);
      if (fj && !P.gr) for (let i = 0; i < G.N; i++) if (G.z[i] > 0) G.z[i] = 330 * (1 - Math.exp(-G.z[i] / 300)); // real fjord peaks are rounded plateaus
      return G;
    }

    // Glaciers: follow large valleys, widen them into U-shapes and carve below sea level; cirques at valley heads
    function glaciers(G) {
      const c = [], nq = P.nA;
      let max = 0; for (let i = 0; i < G.N; i++) if (!G.base[i] && G.z[i] > max) max = G.z[i];
      for (let i = 0; i < G.N; i++) {
        const A = G.acc[i] * cell * cell, x = i % G.w, y = (i / G.w) | 0;
        if (A > 7e5) {
          const q = Math.pow(Math.min(A, 2e7) / 1e6, 0.3);
          const w = Math.min(LY * 0.075, 210 * q) * (1 + 0.25 * nq(x / 40, y / 40, 1)), t = 170 * Math.pow(q, 0.8);
          if (!G.base[i]) c.push({ i, z: Math.max(-115 - P.drown, G.z[i] - 38 * q), r: w * 1.55, w, t, p: 2 });
        } else if (A > 1.1e5 && A < 1.6e5 && G.z[i] > max * 0.45 && !G.base[i] && ((i * 2654435761) >>> 0) % 3 === 0) {
          const w = 150 + 90 * (0.5 + 0.5 * nq(x / 9, y / 9, 1));
          c.push({ i, z: G.z[i] - 18, r: w * 1.35, w, t: 105, p: 2 });
        }
      }
      for (const b of P.arms) {
        for (const p of b.pts) {
          if (p[2] < 0.75) continue;
          const X = Math.round((p[0] / LX + 0.5) * (G.w - 1)), Y = Math.round((p[1] / LY + 0.5) * (G.h - 1)), i = Y * G.w + X;
          if (X < 1 || Y < 1 || X >= G.w - 1 || Y >= G.h - 1) continue;
          const f = Math.max(0, p[2] - 1), w = b.w * (1.05 - 0.35 * f);
          c.push({ i, z: f * 130 - 8, r: w * 1.6, w, t: 190, p: 2 });
        }
      }
      carve(G, c);
    }

    // ------------------------------------------------ canyon: layered plateau carved from the bottom up
    function buildCanyon() {
      let G = makeGrid(...level(2)), T = field(G, P.land); setSea(G, T);
      const Hp = P.elev, dM = distance(G.base, G.w, G.h, G.dx);
      const width = 420 + 260 * r();
      const shape = field(G, (x, y) => 0.5 + 0.5 * P.nB(x / 2600 + 3, y / 2600, 2));
      const high = field(G, (x, y) => P.nA(x / 1900, y / 1900 + 6, 3));
      const river = new Uint8Array(G.N), elevArr = new Float32Array(G.N).fill(1e9), np = P.river.length;
      P.river.forEach((p, k) => {
        const x = Math.round((p[0] / LX + 0.5) * (G.w - 1)), y = Math.round((p[1] / LY + 0.5) * (G.h - 1));
        if (x < 0 || y < 0 || x >= G.w || y >= G.h) return;
        const i = y * G.w + x; river[i] = 1; elevArr[i] = Math.min(elevArr[i], 2 + Hp * 0.2 * Math.pow(1 - k / np, 1.6));
      });
      jitterMesh(G, seed + 1, 0.85);
      const U = new Float32Array(G.N), K = field(G, rock);
      for (let i = 0; i < G.N; i++) {
        K[i] *= 0.02;
        const shore = smooth(0, width * (0.6 + 1.6 * shape[i]), dM[i]);
        G.z[i] = G.base[i] ? -P.drown : 3 + Hp * (0.1 + 0.66 * shore + 0.1 * shape[i]) + Hp * 0.24 * smooth(0.22, 0.4, high[i]) * shore + 26 * P.nK((i % G.w) / 24, ((i / G.w) | 0) / 24, 4);
      }
      const dF = distance(river, G.w, G.h, G.dx);
      for (let i = 0; i < G.N; i++) if (!G.base[i]) G.z[i] -= Hp * 0.2 * Math.exp(-dF[i] / 1500);
      for (let i = 0; i < G.N; i++) if (river[i] && !G.base[i]) G.z[i] -= 12;
      for (let s = 0; s < 6; s++) erode(G, 1.2, U, K, 3e4, 0);
      const pin = () => { for (let i = 0; i < G.N; i++) if (river[i] && !G.base[i]) G.z[i] = Math.min(G.z[i], elevArr[i]); };
      for (let s = 0; s < 16; s++) { pin(); erode(G, 5, U, K, 0, 1.5e5); }
      pin();
      G = resample(G, ...level(1)); T = field(G, P.land); setSea(G, T); jitterMesh(G, seed + 2, 0.85);
      let last = -1;
      P.river.forEach((p, k) => {
        const x = Math.round((p[0] / LX + 0.5) * (G.w - 1)), y = Math.round((p[1] / LY + 0.5) * (G.h - 1)), i = y * G.w + x;
        if (i === last || x < 1 || y < 1 || x >= G.w - 1 || y >= G.h - 1) return;
        last = i;
        const q = 2 + Hp * 0.2 * Math.pow(1 - k / np, 1.6);
        for (let d = -1; d < 8; d++) {
          const j = d < 0 ? i : i + DY[d] * G.w + DX[d];
          if (!G.base[j]) G.z[j] = Math.min(G.z[j], q + (d < 0 ? 0 : 1.5));
        }
      });
      const U1 = new Float32Array(G.N), K1 = field(G, rock);
      for (let i = 0; i < G.N; i++) {
        K1[i] *= 0.02;
        if (G.base[i]) G.z[i] = -P.drown;
        else G.z[i] += 1.6 * P.nK((i % G.w) / 7, ((i / G.w) | 0) / 7, 2);
      }
      for (let s = 0; s < 4; s++) erode(G, 3, U1, K1, 0, 6e4);
      // strata: hard rock = cliff, soft = slope, occasional flat ledge
      const step = 0.5, nT = Math.ceil(900 / step), slope = new Float32Array(nT);
      let q = 0;
      while (q < 900) {
        const hard = 28 + r() * 38, soft = 30 + r() * 45, ledge = r() < 0.45 ? 5 + r() * 6 : 0;
        for (const [s, g] of [[soft, 0.3 + r() * 0.12], [hard, 1.28], [ledge, 0.07]]) {
          for (let a = 0; a < s; a += step) {
            const j = Math.floor((q + a) / step);
            if (j < nT) slope[j] = g;
          }
          q += s;
        }
      }
      const climb = d => {
        const t = new Float32Array(nT);
        for (let j = 0; j < nT; j++) {
          let a = j, m = d;
          while (a < nT && m > 0) { m -= step / slope[a]; a++; }
          t[j] = a * step + (m < 0 && a > j ? m * slope[a - 1] : 0);
        }
        return t;
      };
      const s1 = climb(cell), s2 = climb(cell * R2);
      const up = (t, v) => {
        if (v < 0) return v + 20;
        const f = v / step, j = Math.min(nT - 2, f | 0);
        return t[j] + (t[j + 1] - t[j]) * (f - j);
      };
      const { w, h, z } = G, vary = field(G, (x, y) => clamp(1 + 0.55 * P.nW(x / 260, y / 260, 3), 0.55, 1.6), true);
      const up1 = (s, v, i) => v + (up(s, v) - v) * vary[i];
      for (let g = 0; g < 2; g++) {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = y * w + x; let v = z[i];
          if (x) v = Math.min(v, up1(s1, z[i - 1], i));
          if (y) { v = Math.min(v, up1(s1, z[i - w], i)); if (x) v = Math.min(v, up1(s2, z[i - w - 1], i)); if (x < w - 1) v = Math.min(v, up1(s2, z[i - w + 1], i)); }
          z[i] = v;
        }
        for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
          const i = y * w + x; let v = z[i];
          if (x < w - 1) v = Math.min(v, up1(s1, z[i + 1], i));
          if (y < h - 1) { v = Math.min(v, up1(s1, z[i + w], i)); if (x) v = Math.min(v, up1(s2, z[i + w - 1], i)); if (x < w - 1) v = Math.min(v, up1(s2, z[i + w + 1], i)); }
          z[i] = v;
        }
      }
      smoothTerrain(G, 0.3, 1);
      return G;
    }

    // ------------------------------------------------ atoll: raised reef ring, passes, volcanic remnant in the lagoon
    function buildAtoll() {
      const G = makeGrid(W, H, cell), T = field(G, P.land), s = quantile(T, 1 - P.landQ);
      for (let i = 0; i < G.N; i++) G.base[i] = T[i] <= s ? 1 : 0;
      const d = distance(G.base, W, H, cell), U = new Float32Array(G.N), K = new Float32Array(G.N).fill(0.02);
      const a = r() * TAU, alt = 18 + r() * 26;
      for (let i = 0; i < G.N; i++) {
        if (G.base[i]) { G.z[i] = -2 - Math.min(20, (s - T[i]) * 10); continue; }
        const x = (i % W) * cell - LX / 2, y = ((i / W) | 0) * cell - LY / 2, [dr, t] = P.ring(x, y);
        const side = 0.5 + 0.5 * Math.cos(t - a), h = 4 + alt * Math.pow(side, 1.5); // one side raised higher, like Makatea
        let v = 2 + h * (0.55 * smooth(0, 70, d[i]) + 0.45 * smooth(110, 190, d[i])) + 2.2 * P.nK(x / 210, y / 210, 3) * smooth(0, 120, d[i]) + (dr > 0 ? 3 : 0) * smooth(0, 60, d[i]) * smooth(180, 90, d[i]);
        if (P.core) {
          const [cx, cy, cr] = P.core, q = Math.hypot(x - cx, y - cy), m = 1 + 0.75 * P.nB(x / 620, y / 620, 3);
          if (q < cr * 2) v = Math.max(0, 2 + P.elev * m * Math.pow(Math.max(0, 1 - q / (cr * 1.45)), 1.25));
        }
        G.z[i] = Math.max(1.8, v);
      }
      jitterMesh(G, seed + 1, 0.85);
      for (let k = 0; k < 10; k++) erode(G, 5, U, K, 1.2e3, 5e3);
      for (let i = 0; i < G.N; i++) if (!G.base[i]) G.z[i] = Math.max(1.8, G.z[i]);
      landslides(G, 0.85, 2); smoothTerrain(G, 0.5, 2);
      return G;
    }
  }

  // ---------------------------------------------------------------- experimental types (not yet in game contract)
  // mountainRange: heart of a larger landmass, with no surrounding sea
  function mountainRange(seed, W, H, cell, opts) {
    const q = opts && opts.large ? 1.22 : 1.45, w = Math.round(W * q), h = Math.round(H * q);
    const e = createRelief(seed, 'pangea', w, h, cell, Object.assign({ noLakes: true }, opts));
    const o = new Float32Array(W * H), x0 = (w - W) >> 1, y0 = (h - H) >> 1;
    for (let y = 0; y < H; y++) o.set(e.subarray((y + y0) * w + x0, (y + y0) * w + x0 + W), y * W);
    return o;
  }

  // amazon: wide meandering river (width = wavelength / 11, as in real rivers), levees, oxbows, floodplain, incised uplands
  function amazon(seed, W, H, cell) {
    const r = rng(seed * 31 + 77), nA = noise(seed + 5), nB = noise(seed + 6);
    const LX = (W - 1) * cell, LY = (H - 1) * cell, G = makeGrid(W, H, cell), N = G.N;
    const lam = LY * 0.36 * (0.9 + r() * 0.2), wid = lam / 11, f0 = r() * 6;
    const course = (x, y, dir, maxLen, lm, phase, strength, stop) => {
      const p = []; let s = 0; const y0 = y;
      while (s < maxLen && x > -LX * 0.56 && x < LX * 0.56 && y > -LY * 0.56 && y < LY * 0.56) {
        p.push([x, y]);
        if (stop && stop(x, y)) break;
        const a = dir - (dir === 0 ? clamp((y - y0) / (LY * 0.3), -0.8, 0.8) : 0) + strength * (0.85 + 0.3 * nA(s / lm / 2, phase, 2)) * Math.sin(TAU * s / (lm * 1.7) + phase + 0.9 * nB(s / lm / 1.7, phase + 3, 2));
        x += Math.cos(a) * 20; y += Math.sin(a) * 20; s += 20;
      }
      return p;
    };
    const Y0 = (r() - 0.5) * LY * 0.2, river = course(-LX * 0.55, Y0, 0, 1e6, lam, f0, 1.85);
    const waterDist = new Float32Array(N).fill(1e9), oxbow = new Float32Array(N).fill(1e9);
    const stamp = (o, pts, w) => {
      for (const p of pts) {
        const X = (p[0] / LX + 0.5) * (W - 1), Y = (p[1] / LY + 0.5) * (H - 1), R = Math.ceil(w * 1.2 / cell) + 3;
        for (let y = Math.max(0, Math.floor(Y - R)); y <= Math.min(H - 1, Y + R); y++) {
          for (let x = Math.max(0, Math.floor(X - R)); x <= Math.min(W - 1, X + R); x++) {
            const d = Math.hypot(x - X, y - Y) * cell - w / 2, i = y * W + x;
            if (d < o[i]) o[i] = d;
          }
        }
      }
    };
    stamp(waterDist, river, wid);
    const near = (x, y) => river.some((p, k) => k % 5 === 0 && Math.hypot(p[0] - x, p[1] - y) < wid * 0.4);
    for (const s of [-1, 1]) stamp(waterDist, course((r() - 0.5) * LX * 0.7, s * LY * 0.55, -s * Math.PI / 2, 1e6, lam * 0.3, r() * 6, 1.1, near), Math.max(45, wid * 0.24));
    // oxbows: cut-off remnants of an older course
    const oldCourse = course(-LX * 0.55, Y0 + (r() - 0.5) * lam * 0.3, 0, 1e6, lam * 0.8, f0 + 2.6, 2.05);
    for (let k = 0; k < 16; k++) {
      const a = (r() * oldCourse.length) | 0, L = (lam * (0.4 + r() * 0.4) / 20) | 0;
      stamp(oxbow, oldCourse.slice(a, a + L), wid * (0.45 + r() * 0.3));
    }
    const d = distance(Uint8Array.from(waterDist, v => (v <= 0 ? 1 : 0)), W, H, cell);
    const axis = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      let s = 0, n = 0; const X = (x / (W - 1) - 0.5) * LX;
      for (const p of river) { const w = Math.exp(-(((p[0] - X) / lam) ** 2)); s += p[1] * w; n += w; }
      axis[x] = s / Math.max(1e-9, n);
    }
    const U = new Float32Array(N), K = new Float32Array(N).fill(0.02), upland = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = ((i % W) / (W - 1) - 0.5) * LX, y = (((i / W) | 0) / (H - 1) - 0.5) * LY;
      const dv = Math.abs(y - axis[i % W]) + 420 * nA(x / 1500, y / 1500, 4);
      upland[i] = dv - lam * 0.62;
      G.base[i] = waterDist[i] <= 0 || (upland[i] < 0 && d[i] < 40) ? 1 : 0;
      G.z[i] = G.base[i] ? 1 : 3 + smooth(0, 160, upland[i]) * (38 + 26 * nB(x / 2400, y / 2400, 4)) + 1.5 * nA(x / 200, y / 200, 2);
    }
    jitterMesh(G, seed, 0.85);
    for (let s = 0; s < 26; s++) { erode(G, 12, U, K, 2.5e3, 0); landslides(G, 0.36, 1); }
    smoothTerrain(G, 0.6, 2);
    const out = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const x = (i % W) * cell, y = ((i / W) | 0) * cell;
      let z = G.z[i];
      const g = smooth(140, -60, upland[i]);
      const floodplain = 3.2 + 2.6 * Math.exp(-d[i] / 140) + (d[i] < 700 ? 0.55 * Math.sin((d[i] + 120 * nB(x / 900, y / 900, 2)) / 30) * Math.exp(-d[i] / 260) : 0) + 2.4 * nA(x / 520, y / 520, 4);
      z = lerp(Math.max(2, z), Math.max(1.8, floodplain), g);
      if (waterDist[i] <= 0) z = -2 - Math.min(16, -waterDist[i] * 0.12);
      else if (oxbow[i] <= 0 && upland[i] < 60 && waterDist[i] > wid * 0.55) z = -2;
      else z = Math.max(1.8, z);
      out[i] = z > 0 ? SEA + z / TOP * (1 - SEA) : SEA + z / DEPTH * SEA;
    }
    return out;
  }

  // crop center of a larger grid (edges where water exits stay outside) and normalize to 0..1
  function crop(G, W, H) {
    const o = new Float32Array(W * H), x0 = (G.w - W) >> 1, y0 = (G.h - H) >> 1;
    let mx = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = o[y * W + x] = Math.max(1.5, G.z[(y + y0) * G.w + x + x0]);
      if (v > mx) mx = v;
    }
    const k = mx > 649 ? 649 / mx : 1;
    for (let i = 0; i < o.length; i++) o[i] = SEA + o[i] * k / TOP * (1 - SEA);
    return o;
  }

  // free-form meandering course with varying bend lengths and amplitudes
  function freeCourse(r, n1, n2, from, to, bend, L, step) {
    for (let attempt = 0; attempt < 12; attempt++) {
      const p = [], f = r() * 900, amp = bend * (1 - attempt * 0.075);
      let [x, y] = from, s = 0, dir = Math.atan2(to[1] - y, to[0] - x), ok = true;
      while (p.length < 5000) {
        p.push([x, y]);
        const m = Math.atan2(to[1] - y, to[0] - x), rem = Math.hypot(to[0] - x, to[1] - y);
        if (rem < step * 2) break;
        const calm = smooth(0, L * 1.2, rem);
        const w = m + calm * amp * (0.35 + 0.65 * smooth(-0.35, 0.35, n2(s / (L * 4), f, 1))) * 2.6 * n1(s / L, f + 3, 2);
        let dd = w - dir; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
        dir += clamp(dd, -step / 170, step / 170);
        if (rem < 400) dir = m;
        x += Math.cos(dir) * step; y += Math.sin(dir) * step; s += step;
      }
      if (p.length >= 5000) continue;
      for (let i = 0; i < p.length && ok; i += 4) for (let j = i + 40; j < p.length; j += 4) {
        if (Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) < 420) { ok = false; break; }
      }
      if (ok) return p;
    }
    const p = [], n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step);
    for (let i = 0; i <= n; i++) p.push([lerp(from[0], to[0], i / n), lerp(from[1], to[1], i / n)]);
    return p;
  }

  // crop with sea: z <= 0 becomes a smooth seabed
  function cropSea(G, W, H, cell) {
    const o = new Float32Array(W * H), x0 = (G.w - W) >> 1, y0 = (G.h - H) >> 1;
    let mx = 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = o[y * W + x] = G.z[(y + y0) * G.w + x + x0];
      if (v > mx) mx = v;
    }
    const d = distance(Uint8Array.from(o, v => (v > 0 ? 1 : 0)), W, H, cell), k = mx > 649 ? 649 / mx : 1;
    for (let i = 0; i < o.length; i++) {
      o[i] = o[i] > 0 ? SEA + Math.max(1.2, o[i] * k) / TOP * (1 - SEA) : SEA - Math.min(115, 1 + d[i] * 0.06) / DEPTH * SEA;
    }
    return o;
  }

  // Sediments fill re-entrant corners of the shoreline: each pass turns sea into land where land dominates within R, leaving crescent beaches
  function beaches(G, R, passes, n) {
    const { w, h, dx, z } = G, b = Math.max(1, Math.round(R / dx)), S = new Float64Array((w + 1) * (h + 1));
    const m = Math.max(1, Math.round(b * 0.55));
    for (let g = 0; g < passes; g++) {
      for (let y = 0; y < h; y++) {
        let a = 0;
        const row = y * w, sRow = (y + 1) * (w + 1), prevS = y * (w + 1);
        for (let x = 0; x < w; x++) {
          if (z[row + x] > 0) a++;
          S[sRow + x + 1] = S[prevS + x + 1] + a;
        }
      }
      const q = (x, y, rx, ry) => {
        const x0 = Math.max(0, x - rx), y0 = Math.max(0, y - ry), x1 = Math.min(w, x + rx + 1), y1 = Math.min(h, y + ry + 1);
        return [S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0], (x1 - x0) * (y1 - y0)];
      };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (z[i] > 0) continue;
        const A = q(x, y, b, m), B = q(x, y, m, b);
        if ((A[0] + B[0]) / (A[1] + B[1]) > 0.53 + 0.09 * n(x * dx / 1300, y * dx / 1300 + 3, 3)) {
          z[i] = 1.5 + 0.35 * Math.min(12, passes - g);
        }
      }
    }
  }

  // removes sea puddles and islets that are too small
  function cleanup(G, minLand, minSea) {
    const { w, h, z, N, stack } = G, seen = new Uint8Array(N);
    for (let s = 0; s < N; s++) {
      if (seen[s]) continue;
      const isLand = z[s] > 0;
      let a = 0, b = 0, onEdge = false;
      stack[b++] = s; seen[s] = 1;
      while (a < b) {
        const c = stack[a++], x = c % w, y = (c / w) | 0;
        if (!x || !y || x === w - 1 || y === h - 1) onEdge = true;
        for (let d = 0; d < 8; d += 2) {
          const X = x + DX[d], Y = y + DY[d];
          if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const m = Y * w + X;
          if (!seen[m] && (z[m] > 0) === isLand) { seen[m] = 1; stack[b++] = m; }
        }
      }
      if (!onEdge && b < (isLand ? minLand : minSea)) for (let k = 0; k < b; k++) z[stack[k]] = isLand ? -2 : 2;
    }
  }

  // Rivers: where water flows. z in meters (sea <= 0). A river starts where upstream area exceeds areaMin km2.
  // Each river: { points: [[x, y, areaKm2, elev], ...] from source to mouth or confluence, order: 1 = stream (Strahler) }
  function rivers(z, W, H, cell, areaMin, melt) {
    const G = makeGrid(W, H, cell), N = G.N, km = cell * cell / 1e6, min = areaMin || 0.4;
    G.z.set(z);
    for (let i = 0; i < N; i++) G.base[i] = z[i] <= 0 ? 1 : 0;
    flow(G);
    const { dir, acc, ord } = G;
    const channel = new Uint8Array(N), maxOrd = new Uint8Array(N), countMax = new Uint8Array(N);
    const order = new Uint8Array(N), area = new Float32Array(N), done = new Uint8Array(N), out = [];
    for (let i = 0; i < N; i++) area[i] = z[i] > 0 ? acc[i] * km : 0;
    if (melt) {
      const m = Float32Array.from(melt);
      for (let j = N - 1; j >= 0; j--) {
        const i = ord[j];
        if (!m[i]) continue;
        if (z[i] > 0) area[i] += m[i];
        if (dir[i] >= 0) m[dir[i]] += m[i];
      }
    }
    for (let i = 0; i < N; i++) if (z[i] > 0 && area[i] >= min) channel[i] = 1;
    for (let j = N - 1; j >= 0; j--) {
      const i = ord[j];
      if (!channel[i]) continue;
      order[i] = maxOrd[i] ? maxOrd[i] + (countMax[i] > 1 ? 1 : 0) : 1;
      const r = dir[i];
      if (r < 0) continue;
      if (order[i] > maxOrd[r]) { maxOrd[r] = order[i]; countMax[r] = 1; }
      else if (order[i] === maxOrd[r]) countMax[r]++;
    }
    const len = new Float32Array(N), src = new Int32Array(N).fill(-1);
    for (let j = N - 1; j >= 0; j--) {
      const i = ord[j];
      if (!channel[i]) continue;
      if (src[i] < 0) src[i] = i;
      const r = dir[i];
      if (r >= 0 && channel[r] && len[i] + 1 > len[r]) { len[r] = len[i] + 1; src[r] = src[i]; }
    }
    const S = [], hasIn = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (channel[i] && dir[i] >= 0) hasIn[dir[i]] = 1;
    for (let i = 0; i < N; i++) if (channel[i] && !hasIn[i]) S.push(i);
    const traceLen = s => { let n = 0, c = s; while (c >= 0 && channel[c] && src[c] === s) { n++; c = dir[c]; } return n; };
    const L = new Map(S.map(s => [s, traceLen(s)]));
    S.sort((a, b) => L.get(b) - L.get(a) || a - b);
    for (const s of S) {
      const p = []; let c = s, o = 1;
      while (c >= 0) {
        p.push([c % W, (c / W) | 0, +area[c].toFixed(3), +Math.max(0, z[c]).toFixed(1)]);
        if (!channel[c] || done[c]) break;
        o = Math.max(o, order[c]);
        done[c] = 1;
        c = dir[c];
      }
      if (p.length > 3) out.push({ order: o, points: p });
    }
    return { rivers: out, area };
  }

  const wordMap = (seed, W, H, cell, word, opts) => createRelief(seed, 'islands', W, H, cell, Object.assign({}, opts, { word }));

  createRelief.record = f => { recorder = f; };
  createRelief.rivers = rivers;
  createRelief.exponent = setExponent;
  createRelief.rock = () => rock_;
  createRelief.forget = () => { rock_ = null; };
  createRelief.test = { wordMap, mountainRange, amazon };
  // tools lent to landforms.js
  createRelief.kit = { rng, noise, clamp, lerp, smooth, makeGrid, jitterMesh, flow, erode, landslides, smoothTerrain, distance, cradle, carve, resample, strata, keepRock, crop, cropSea, freeCourse, beaches, cleanup, record: (...a) => { if (recorder) recorder(...a); }, DX, DY, R2 };
  createRelief.TYPES = TYPES;
  createRelief.SIZES = { S: [201, 133], M: [401, 265], L: [601, 397] };
  if (typeof module !== 'undefined' && module.exports) module.exports = createRelief;
  root.createRelief = createRelief;
})(typeof globalThis !== 'undefined' ? globalThis : this);
