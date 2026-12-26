// The map that opens first is saved next to the page, so it is there at once. pack(value) -> bytes, unpack(bytes) -> value: plain objects, lists, numbers and
// typed arrays; an object that appears twice stays one object. Heights of the steps are kept to 5 cm, each as the difference from the one before.
(function (root) {
  'use strict';
  const KINDS = { Float32Array, Float64Array, Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array };
  function pack(value) {
    const seen = new Map(), many = new Set(), parts = []; let size = 0, ids = 0; const visit = v => { if (!v || typeof v !== 'object') return; if (seen.has(v)) { many.add(v); return; } seen.set(v, 0); if (!ArrayBuffer.isView(v)) for (const k in v) visit(v[k]); }; visit(value); seen.clear();
    const put = v => { if (typeof v === 'number' && !Number.isFinite(v)) return { $n: String(v) }; if (typeof v === 'function') throw new Error('a function cannot be saved'); if (!v || typeof v !== 'object') return v; if (seen.has(v)) return { $r: seen.get(v) }; const id = many.has(v) ? ++ids : 0; if (id) seen.set(v, id); let o;
      if (ArrayBuffer.isView(v)) { const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength), n = v.BYTES_PER_ELEMENT, c = new Uint8Array(b.length), m = v.length; for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) c[j * m + i] = b[i * n + j]; o = { $a: v.constructor.name, at: size, n: m }; parts.push(c); size += c.length; }   // first bytes together, then second bytes: packs better
      else if (Array.isArray(v)) o = v.map(put); else { if (v instanceof Map || v instanceof Set) throw new Error('only plain objects'); o = {}; for (const k in v) if (v[k] !== undefined) o[k] = put(v[k]); }
      return id ? { $d: id, v: o } : o; };
    const head = new TextEncoder().encode(JSON.stringify(put(value))), out = new Uint8Array(4 + head.length + size); new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4); let p = 4 + head.length; for (const c of parts) { out.set(c, p); p += c.length; } return out;
  }
  function unpack(bytes) {
    const h = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true), base = 4 + h, ids = [], get = o => { if (!o || typeof o !== 'object') return o; if (Array.isArray(o)) { const l = o; for (let i = 0; i < l.length; i++) l[i] = get(l[i]); return l; } if (o.$n) return +o.$n; if (o.$r) return ids[o.$r]; if (o.$d) { const v = o.v; if (v.$a) return ids[o.$d] = get(v); ids[o.$d] = v; return get(v); }
      if (o.$a) { const K = KINDS[o.$a], n = K.BYTES_PER_ELEMENT, m = o.n, b = new Uint8Array(m * n), s = base + o.at; for (let j = 0; j < n; j++) { const f = s + j * m; for (let i = 0, k = j; i < m; i++, k += n) b[k] = bytes[f + i]; } return new K(b.buffer); } for (const k in o) o[k] = get(o[k]); return o; };
    return get(JSON.parse(new TextDecoder().decode(bytes.subarray(4, base))));
  }
  const thin = steps => { let was = null; return steps.map(s => { const n = s.heights.length, q = new Int16Array(n), d = new Int16Array(n), same = was && was.length === n; for (let i = 0; i < n; i++) { q[i] = Math.max(-32000, Math.min(32000, Math.round(s.heights[i] * 20))); d[i] = same ? q[i] - was[i] : i % s.width ? q[i] - q[i - 1] : q[i]; } was = q; return { ...s, heights: d, after: !!same }; }); };
  const full = steps => { let was = null; return steps.map(s => { const n = s.heights.length, q = s.heights; for (let i = 0; i < n; i++) q[i] = s.after ? q[i] + was[i] : i % s.width ? q[i] + q[i - 1] : q[i]; was = q; const h = new Float32Array(n); for (let i = 0; i < n; i++) h[i] = q[i] / 20; const { after, ...o } = s; return { ...o, heights: h }; }); };
  /** open(name, stamp): loads a file made by build.js, as a script so that it also works from disk. Fails if it is missing or was made by another version */
  const open = (name, stamp) => new Promise((yes, no) => { const e = document.createElement('script'); root.FIRST_FILE = (made, text) => { delete root.FIRST_FILE; if (made !== stamp) { no(new Error('made by another version')); return; }
    const s = atob(text), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(a => yes(unpack(new Uint8Array(a)))).catch(no); }; e.onerror = () => no(new Error('no ' + name)); e.onload = () => e.remove(); e.src = name + '?' + stamp; document.head.append(e); });
  const api = { pack, unpack, thin, full, open }; if (typeof module !== 'undefined' && module.exports) module.exports = api; root.TerrainFirst = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
