// Every building of a place: Overture Maps joins what people drew in OpenStreetMap with the houses that computers recognised in photographs from above (Microsoft, Google, Esri and others).
// They come as vector tiles inside one very large file (PMTiles), of which only the needed pieces are downloaded. No key, no account.
//   const { list, release } = await TerrainTiles.buildings([south, west, north, east], say);   list: [{ id, tags, parts, rings: [[[lon, lat], ...], ...] }]
// (c) OpenStreetMap contributors, Overture Maps Foundation, ODbL
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, STORE = 'https://overturemaps-extras-us-west-2.s3.amazonaws.com/', Z = 14, text = new TextDecoder();
  async function get(url, from, size, seconds = 40) {
    for (let k = 0; ; k++) {
      const c = new AbortController(), stop = setTimeout(() => c.abort(), seconds * 1000);
      try { const r = await fetch(url, { signal: c.signal, headers: { ...(size ? { Range: `bytes=${from}-${from + size - 1}` } : {}), ...(node ? { 'User-Agent': 'realistic-terrain-js' } : {}) } }); if (!r.ok || size && r.status !== 206) throw new Error('answer ' + r.status); return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (k > 1) throw e; await new Promise(r => setTimeout(r, 700)); } finally { clearTimeout(stop); }
    }
  }
  const open = async b => b[0] === 31 && b[1] === 139 ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()) : b;
  /** numbers of any length, 7 bits a byte */
  function reader(b, p = 0, end = b.length) {
    const r = { p, end, more: () => r.p < r.end, int() { let v = 0, m = 1, c; do { if (r.p >= b.length) throw new Error('short tile'); c = b[r.p++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; }, sub() { const n = r.int(), s = reader(b, r.p, r.p + n); r.p += n; return s; }, bytes() { const n = r.int(), s = b.subarray(r.p, r.p + n); r.p += n; return s; }, skip(t) { if (t === 0) r.int(); else if (t === 1) r.p += 8; else if (t === 2) { const n = r.int(); r.p += n; } else if (t === 5) r.p += 4; else throw new Error('odd tile'); } }; return r;
  }
  const signed = v => v % 2 ? -(v + 1) / 2 : v / 2;

  // ---- PMTiles 3: a header, an index of the pieces (in two storeys) and the pieces, in the order of a Hilbert curve
  function hilbert(z, x, y) { let id = (4 ** z - 1) / 3; for (let s = 2 ** (z - 1); s >= 1; s /= 2) { const a = Math.floor(x / s) % 2, b = Math.floor(y / s) % 2; id += s * s * ((3 * a) ^ b); x %= s; y %= s; if (!b) { if (a) { x = s - 1 - x; y = s - 1 - y; } const t = x; x = y; y = t; } } return id; }
  function index(b) { const r = reader(b), n = r.int(), o = []; let id = 0; for (let i = 0; i < n; i++) o.push({ id: id += r.int() }); for (const e of o) e.run = r.int(); for (const e of o) e.size = r.int(); o.forEach((e, i) => { const v = r.int(); e.at = v ? v - 1 : o[i - 1].at + o[i - 1].size; }); return o; }
  const seek = (list, id) => { let a = 0, b = list.length - 1; while (a <= b) { const m = (a + b) >> 1; if (list[m].id <= id) a = m + 1; else b = m - 1; } const e = list[b]; return e && (!e.run || id < e.id + e.run) ? e : null; };

  // ---- a vector tile: layers, features, tags
  function layers(b) {
    const r = reader(b), out = {}; while (r.more()) { const k = r.int(); if (k !== 26) { r.skip(k & 7); continue; } const l = r.sub(), keys = [], values = [], raw = []; let name = '', extent = 4096;
      while (l.more()) { const q = l.int(), f = q >> 3; if (f === 1) name = text.decode(l.bytes()); else if (f === 2) raw.push(l.sub()); else if (f === 3) keys.push(text.decode(l.bytes())); else if (f === 5) extent = l.int(); else if (f === 4) { const v = l.sub(); let val = null; while (v.more()) { const t = v.int(), n = t >> 3; if (n === 1) val = text.decode(v.bytes()); else if (n === 2 || n === 3) { const d = new DataView(b.buffer, b.byteOffset + v.p, n === 2 ? 4 : 8); val = n === 2 ? d.getFloat32(0, true) : d.getFloat64(0, true); v.p += n === 2 ? 4 : 8; } else if (n === 6) val = signed(v.int()); else if (n === 7) val = !!v.int(); else val = v.int(); } values.push(val); } else l.skip(q & 7); }
      out[name] = { extent, features: raw.map(f => { const tags = {}, rings = []; let type = 0; while (f.more()) { const q = f.int(), n = q >> 3; if (n === 2) { const s = f.sub(); while (s.more()) { const k = keys[s.int()]; tags[k] = values[s.int()]; } } else if (n === 3) type = f.int(); else if (n === 4) { const s = f.sub(); let x = 0, y = 0, ring = null; while (s.more()) { const c = s.int(), o = c & 7, m = c >> 3; if (o === 7) { if (ring) ring.push(ring[0].slice()); continue; } for (let i = 0; i < m; i++) { x += signed(s.int()); y += signed(s.int()); if (o === 1) rings.push(ring = []); ring.push([x, y]); } } } else f.skip(q & 7); } return { tags, rings, type }; }) }; }
    return out;
  }
  const area = r => { let s = 0; for (let i = 1; i < r.length; i++) s += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; return s / 2; };
  /** a ring cut to the square of its tile */
  function cut(r, E) { let l = r.slice(0, -1); for (const [k, v, s] of [[0, 0, 1], [0, E, -1], [1, 0, 1], [1, E, -1]]) { const o = [], on = p => (p[k] - v) * s >= 0; l.forEach((b, i) => { const a = l[(i + l.length - 1) % l.length]; if (on(a) !== on(b)) { const u = (v - a[k]) / (b[k] - a[k]); o.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } if (on(b)) o.push(b); }); l = o; } return l.length > 2 ? [...l, l[0]] : null; }

  async function buildings(box, say = () => {}) {
    // the newest release: a new one comes out every month, and old ones are taken away
    const names = [...text.decode(await get(STORE + '?list-type=2&prefix=tiles/&delimiter=/', 0, 0, 20)).matchAll(/<Prefix>tiles\/(\d{4}-\d\d-\d\d\.\d+)\/<\/Prefix>/g)].map(m => m[1]).sort(), release = names[names.length - 1]; if (!release) throw new Error('no release');
    const url = STORE + 'tiles/' + release + '/buildings.pmtiles', head = await get(url, 0, 16384), v = new DataView(head.buffer, head.byteOffset), u = o => Number(v.getBigUint64(o, true)); if (text.decode(head.subarray(0, 7)) !== 'PMTiles' || head[7] !== 3 || head[97] > 2 || head[98] > 2 || head[101] !== Z) throw new Error('the file of the buildings has changed'); const top = index(await open(head.subarray(u(8), u(8) + u(16)))), kept = new Map();
    const n = 2 ** Z, X = l => Math.floor((l + 180) / 360 * n), Y = l => Math.floor((1 - Math.asinh(Math.tan(l * Math.PI / 180)) / Math.PI) / 2 * n), want = []; for (let y = Y(box[2]); y <= Y(box[0]); y++) for (let x = X(box[1]); x <= X(box[3]); x++) want.push([((x % n) + n) % n, y, x]);
    const find = async id => { let e = seek(top, id); for (let k = 0; e && !e.run && k < 3; k++) { const at = u(40) + e.at, size = e.size; if (!kept.has(at)) kept.set(at, get(url, at, size).then(open).then(index)); e = seek(await kept.get(at), id); } return e; };
    const whole = new Map(), pieces = new Map(), parts = new Map(), all = want.length; let done = 0; const work = async () => { for (let q; (q = want.pop());) { const e = await find(hilbert(Z, q[0], q[1])); if (e) { const L = layers(await open(await get(url, u(56) + e.at, e.size))); for (const kind of ['building', 'building_part']) { const l = L[kind]; if (!l) continue; const E = l.extent, to = p => { const m = Math.PI * (1 - 2 * (q[1] + p[1] / E) / n); return [(q[2] + p[0] / E) / n * 360 - 180, Math.atan(Math.sinh(m)) * 180 / Math.PI]; };
        for (const f of l.features) { if (f.type !== 3 || !f.tags.id) continue; let a = 1e9, b = -1e9; for (const r of f.rings) for (const p of r) { a = Math.min(a, p[0], p[1]); b = Math.max(b, p[0], p[1]); } const id = f.tags.id, o = { id, tags: f.tags, part: kind !== 'building' }, set = o.part ? parts : whole;
          // a house on the border is in both tiles. If one has it whole, that one; else each gives the piece inside its own square
          if (a > -E * .0137 && b < E * 1.0137) { if (!set.has(id)) set.set(id, { ...o, rings: f.rings.map(r => r.map(to)) }); } else { const c = f.rings.map(r => cut(r, E)).filter(r => r && Math.abs(area(r)) > 1); if (c.length) (pieces.get(id) || pieces.set(id, []).get(id)).push({ ...o, cut: true, rings: c.map(r => r.map(to)) }); } } } } say(`Real houses, square ${++done} of ${all}`); } };
    await Promise.all([work(), work(), work(), work(), work(), work()]); const list = [...whole.values()], sub = [...parts.values()]; for (const [id, l] of pieces) if (!whole.has(id) && !parts.has(id)) for (const p of l) (p.part ? sub : list).push(p); const by = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0; return { release, list: list.sort(by), parts: sub.sort(by) };
  }
  const api = { buildings, layers, hilbert, index, seek, cut, reader }; if (node) module.exports = api; root.TerrainTiles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
