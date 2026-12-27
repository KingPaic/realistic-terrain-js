// The road network as a graph, and the names of the towns.
//   names(t)            gives every place of t.people an invented name that fits where it stands (hill, river, sea, harbour...), the same for the same seed
//   graph(t)            { nodes: [{ id, x, y, z, place }], edges: [{ id, a, b, road, kind, km, minutes, traffic, bridges, tunnels, points }] }, x and y in cells
//   route(g, from, to)  the quickest way from one node to another: { edges: [[edge, forwards]], km, minutes } or null
//   path(t, g, way)     the same way as one line of points [x, y, z, part, kind]: what a car follows
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const random = seed => { let a = seed * 2654435761 >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  // Families of sounds: stems and endings that go together, and words for what stands near the town. All invented; a real place may share one by chance
  const TONGUE = {
    south: { a: ['Bel', 'Mont', 'Roc', 'Cast', 'Val', 'Ser', 'Pog', 'Cam', 'Fon', 'Mar', 'Ver', 'Gal', 'Lam', 'Tor', 'Vig', 'Col', 'Pian', 'Ort', 'Sal', 'Cer'], b: ['ena', 'alto', 'ella', 'orio', 'ano', 'iglia', 'etta', 'ara', 'ino', 'ona', 'asco', 'ale', 'eto', 'essa', 'uolo', 'ate'], high: ['Monte ', 'Rocca ', 'Poggio '], river: ['Ponte ', 'Riva '], sea: ['Marina di ', 'Cala '], port: ['Porto '], tail: { river: [' al Fiume', ' sul Guado'], sea: [' a Mare'], high: [' Alta', ' in Colle'] } },
    north: { a: ['Sol', 'Nor', 'Hav', 'Bjor', 'Grim', 'Ulv', 'Skar', 'Tor', 'Eid', 'Lang', 'Hel', 'Stor', 'Kval', 'Ras', 'Aur', 'Fure', 'Mol', 'Vik'], b: ['vik', 'nes', 'dal', 'fjell', 'sund', 'heim', 'stad', 'berg', 'vag', 'strand', 'lund', 'sand'], high: ['Ovre '], river: ['Elve'], sea: ['Ytre '], port: ['Havn'], tail: { river: [' ved Elva'], sea: [''], high: [''] } },
    west: { a: ['Red', 'Dry', 'Silver', 'Copper', 'Cotton', 'Eagle', 'Lone', 'Dusty', 'Amber', 'Juniper', 'Coyote', 'Sage', 'Stone', 'Willow'], b: [' Creek', ' Bend', ' Mesa', ' Wells', ' Springs', ' Rock', ' Flat', ' Junction', ' Ridge', ' Hollow'], high: [], river: [], sea: [], port: ['Port '], tail: {} },
    reef: { a: ['Va', 'Ta', 'Ma', 'Ra', 'Fa', 'Hu', 'Mo', 'Te', 'Pu', 'Ana', 'Ho', 'Ari'], b: ['iara', 'hine', 'utea', 'roa', 'nui', 'toru', 'pahi', 'mana', 'vaha', 'rere', 'tiki', 'oru'], high: ['Mou\u2019a '], river: ['Vai '], sea: ['Moana '], port: ['Ava '], tail: {} },
    basin: { a: ['Ita', 'Para', 'Jura', 'Tapi', 'Mara', 'Uru', 'Caru', 'Ara', 'Pira', 'Tucu', 'Abai', 'Igara'], b: ['tinga', 'cema', 'poranga', 'una', 'mirim', 'guara', 'piranga', 'tuba', 'coara', 'nema'], high: ['Serra '], river: ['Barra do ', 'Porto '], sea: [], port: ['Porto '], tail: { river: [' do Rio'] } } };
  const FAMILY = { fjords: 'north', canyon: 'west', atoll: 'reef', amazon: 'basin' }, SAINTS = ['San Lario', 'Santa Verena', 'San Tobio', 'Sant\u2019Elmo', 'San Crisanto', 'Santa Fiora', 'San Bruno', 'Santa Livia'];

  function names(t) {
    const P = t.people; if (!P) return []; const { width: W, height: H, cellSize: C } = t, z = t.natural || t.heights, rnd = random((t.seed | 0) * 131 + 77), L = TONGUE[FAMILY[t.type] || 'south'], used = new Set(), pick = l => l[rnd() * l.length | 0], top = Math.max(200, t.maxHeight), reach = C > 200 ? 9000 : C > 60 ? 1300 : 420;
    const at = (x, y) => z[clamp(Math.round(y), 0, H - 1) * W + clamp(Math.round(x), 0, W - 1)];
    for (const p of P.places) {
      if (t.cheat) { p.name = t.cheat.towns.reduce((a, b) => hyp(a.x - p.x, a.y - p.y) < hyp(b.x - p.x, b.y - p.y) ? a : b).name; continue; }
      let sea = false, river = false; for (let k = 0; k < 16 && !sea; k++) for (const f of [.4, .8, 1.1]) { const a = k * .3927, r = (p.radius + reach) / C * f; if (at(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r) <= 0 && t.type !== 'amazon') sea = true; }
      for (const r of t.rivers) { if (river) break; for (const q of r.points) if (hyp(q[0] - p.x, q[1] - p.y) * C < Math.max(p.radius * .8, reach * .5)) { river = true; break; } }
      const high = at(p.x, p.y) > top * .38, kind = p.form === 'port' || p.trade === 'port' ? 'port' : sea ? 'sea' : high ? 'high' : river ? 'river' : ''; let n = ''; for (let g = 0; g < 60 && (!n || used.has(n)); g++) { const core = pick(L.a) + pick(L.b), d = rnd(); n = L === TONGUE.south && d < .10 ? pick(SAINTS) : kind && L[kind] && L[kind].length && d < .42 ? pick(L[kind]) + (/ $/.test(L[kind][0]) ? core : core.toLowerCase()) : kind && L.tail[kind] && d < .60 ? core + pick(L.tail[kind]) : core; if (g > 40) n += ' ' + (g - 39); }
      n = n.replace(/(.)\1\1/g, '$1$1'); used.add(n); p.name = n; }
    return P.places.map(p => p.name);
  }

  const SPEED = { motorway: 110, main: 70, local: 45, lane: 30, ramp: 45, street: 25 };
  /** graph(t, { streets: false }) */
  function graph(t, o) {
    const P = t.people; if (!P) return { nodes: [], edges: [] }; const { width: W, height: H, cellSize: C } = t, huge = C > 200, list = P.roads.map((r, i) => ({ o: r, road: i, kind: r.kind, w: r.width || P.widths && P.widths[r.kind] || { motorway: 25, main: 10.5, local: 8.5, lane: 5.5, ramp: 7 }[r.kind] || 8 })); if (o && o.streets) P.streets.forEach((s, i) => { if (!s.path) list.push({ o: s, street: i, kind: 'street', w: s.width }); });
    const h = (x, y) => { x = clamp(x, 0, W - 1.001); y = clamp(y, 0, H - 1.001); const i = (y | 0) * W + (x | 0), u = x % 1, v = y % 1, z = t.heights; return Math.max(0, (z[i] * (1 - u) + z[i + 1] * u) * (1 - v) + (z[i + W] * (1 - u) + z[i + W + 1] * u) * v); };
    // cuts[i]: where line i has a node, as [position along the line (point number and fraction), node]
    const nodes = [], cuts = list.map(() => []), B = Math.max(2, 80 / C), grid = new Map(), put = (k, v) => { const a = grid.get(k); a ? a.push(v) : grid.set(k, [v]); }; list.forEach((l, i) => { const q = l.o.points; for (let k = 1; k < q.length; k++) { const n = Math.ceil(hyp(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]) / B * 2) || 1; let last = NaN; for (let e = 0; e <= n; e++) { const c = Math.floor((q[k - 1][0] + (q[k][0] - q[k - 1][0]) * e / n) / B) * 100003 + Math.floor((q[k - 1][1] + (q[k][1] - q[k - 1][1]) * e / n) / B); if (c !== last) put(c, [i, k]); last = c; } } });
    const node_ = (x, y, z) => { for (const n of nodes) if (hyp(n.x - x, n.y - y) * C < (huge ? 300 : C > 60 ? 25 : 1.5) && (huge || Math.abs(n.z - z) < (C > 60 ? 20 : 5))) return n; const n = { id: nodes.length, x, y, z, place: -1 }; nodes.push(n); return n; };
    // an end that lies on another line makes a node there; a road that joins the side of a motorway does so by a ramp only
    list.forEach((l, i) => { const q = l.o.points, last = q.length - 1; if (l.o.ring) return; for (const e of [0, last]) { const p = q[e], z = p[2] === undefined ? h(p[0], p[1]) : p[2], n = node_(p[0], p[1], z); cuts[i].push([e, n]);
        const X = Math.floor(p[0] / B), Y = Math.floor(p[1] / B), best = new Map(); for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) for (const [j, k] of grid.get((X + a) * 100003 + Y + b) || []) { if (j === i) continue; const m = list[j], A = m.o.points[k - 1], D = m.o.points[k], dx = D[0] - A[0], dy = D[1] - A[1], u = clamp(((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = hyp(A[0] + dx * u - p[0], A[1] + dy * u - p[1]) * C, za = A[2] === undefined ? z : A[2] + (D[2] - A[2]) * u; if (d > (huge ? C * .6 : C > 60 ? 45 : m.w / 2 + 4.5) || !huge && Math.abs(za - z) > (C > 60 ? 25 : 7)) continue; if (m.kind === 'motorway' && l.kind !== 'ramp' && l.kind !== 'motorway' && !huge && C < 60) continue; const o = best.get(j); if (!o || d < o[0]) best.set(j, [d, k - 1 + u]); }
        for (const [j, [, s]] of best) cuts[j].push([s, n]); } });
    P.places.forEach((p, k) => { let b = null, m = 1e9; for (const n of nodes) { const d = hyp(n.x - p.x, n.y - p.y) * C; if (d < m) { m = d; b = n; } }
      let on = null, v = 1e9; list.forEach((l, i) => { if (l.kind === 'motorway' || l.kind === 'ramp' || l.kind === 'street' || l.o.ring) return; const q = l.o.points; for (let e = 1; e < q.length; e++) { const A = q[e - 1], D = q[e], dx = D[0] - A[0], dy = D[1] - A[1], u = clamp(((p.x - A[0]) * dx + (p.y - A[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = hyp(A[0] + dx * u - p.x, A[1] + dy * u - p.y) * C; if (d < v) { v = d; on = [i, e - 1 + u, A[0] + dx * u, A[1] + dy * u, A[2] + (D[2] - A[2]) * u]; } } });
      if (on && v + 5 < m && v < Math.max(p.radius, 3 * C)) { b = node_(on[2], on[3], on[4]); cuts[on[0]].push([on[1], b]); m = v; } if (b && m < Math.max(p.radius * 1.3, 4 * C)) { p.node = b.id; if (b.place < 0) b.place = k; } });
    const edges = [], slice = (l, a, b) => { const q = l.o.points, f = s => { const i = Math.min(q.length - 2, s | 0), u = s - i; return [0, 1, 2].map(k => q[i][k] === undefined ? undefined : q[i][k] + (q[i + 1][k] - q[i][k]) * u).concat(q[u > .5 ? i + 1 : i][3] || 0); }, out = [f(a)]; for (let i = Math.floor(a) + 1; i < b; i++) out.push(q[i]); out.push(f(b)); return out[0][2] === undefined ? out.map(e => [e[0], e[1], e[3] === 1 && Number.isFinite(e[2]) ? e[2] : undefined, e[3] || 0]) : out; };   // copies: the points belong to the map
    list.forEach((l, i) => { const c = cuts[i].sort((a, b) => a[0] - b[0]), add = (a, b, pts) => { let km = 0, br = 0, tu = 0; for (let k = 1; k < pts.length; k++) { const d = hyp(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) * C / 1000; km += d; if (pts[k][3] === 1) br += d; if (pts[k][3] === 2) tu += d; } if (a === b && km < .02) return; edges.push({ id: edges.length, a: a.id, b: b.id, road: l.road === undefined ? -1 : l.road, kind: l.kind, km, minutes: km / SPEED[l.kind] * 60, traffic: l.o.traffic || 0, width: l.w, ...(l.o.one ? { one: true } : {}), bridges: br, tunnels: tu, points: pts }); };
      if (l.o.ring) { if (c.length) for (let k = 0; k < c.length; k++) { const A = c[k], D = c[(k + 1) % c.length], n = l.o.points.length - 1; if (k + 1 < c.length) add(A[1], D[1], slice(l, A[0], D[0])); else { const p = slice(l, A[0], n); if (D[0] > 0) p.push(...slice(l, 0, D[0])); add(A[1], D[1], p); } } return; }
      for (let k = 1; k < c.length; k++) if (c[k][0] - c[k - 1][0] > 1e-6) add(c[k - 1][1], c[k][1], slice(l, c[k - 1][0], c[k][0])); });
    return { nodes, edges };
  }
  /** the quickest way: Dijkstra with a binary heap */
  function route(g, from, to) {
    const links = g.links || (g.links = (() => { const l = g.nodes.map(() => []); for (const e of g.edges) { l[e.a].push([e.b, e, true]); l[e.b].push([e.a, e, false]); } return l; })()), d = new Float64Array(g.nodes.length).fill(1e18), prev = [], heap = [[0, from]], swap = (a, b) => { const q = heap[a]; heap[a] = heap[b]; heap[b] = q; }; d[from] = 0;
    while (heap.length) { const [v, u] = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; swap(i, c); i = c; } } if (v > d[u]) continue; if (u === to) break;
      for (const [w, e, f] of links[u]) { const n = v + e.minutes + .05; if (n < d[w]) { d[w] = n; prev[w] = [u, e, f]; heap.push([n, w]); for (let i = heap.length - 1; i;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; swap(i, p); i = p; } } } }
    if (d[to] > 1e17) return null; const edges = []; let km = 0; for (let u = to; u !== from;) { const [p, e, f] = prev[u]; edges.push([e, f]); km += e.km; u = p; } edges.reverse(); return { edges, km, minutes: d[to] };
  }
  function path(t, way) {
    const out = [], C = t.cellSize; for (const [e, f] of way.edges) { const p = f ? e.points : e.points.slice().reverse(); p.forEach((q, i) => { const l = out[out.length - 1]; if (l && hyp(l[0] - q[0], l[1] - q[1]) * C < 1) { if (i) return; out.pop(); } out.push([q[0], q[1], q[2], q[3] || 0, e.kind, e.id]); }); } return out;
  }
  const api = { names, graph, route, path, SPEED }; if (node) module.exports = api; root.TerrainNetwork = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
