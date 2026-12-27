#!/usr/bin/env node
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), T = require('../src/index.js');
const HELP = `realistic-terrain: mountains, valleys and rivers shaped by simulated erosion

  node bin/terrain.js --type mountains --seed 8 --out out/alps

  --type    ${T.TYPES.join(' | ')}
  --seed    whole number; same seed, same map            (default 1)
  --size    S 5 km | M 10 km | L 15 km | 100km | 1000km  (default M)
  --width --height --cell   custom grid: cells and metres per cell
  --word    text for --type word: one letter, one island
  --people  adds roads, bridges, tunnels, towns and villages   (off by default)
  --traffic 0.3 quiet | 1 normal | 4 busy: what is worth building (default 1)
  --density 0.4 empty | 1 normal | 5 crowded: how many places   (default 1)
  --plains  adds flat sites of about 1 km x 400 m
  --rivers  km2 of upstream land that start a river      (default: by size, 0.1 at 25 m)
  --only    comma list of: heightmap,water,relief,rivers,sheet,json,glb,raw   (default: all but raw)
  --scale   pixels per cell in the pictures              (default 2)
  --step    3D model: keep one cell every n              (default 1, 2 on big maps)
  --raw     side of the RAW for Unity Terrain            (default 1025)
  --out     output path without extension                (default ./terrain)

A real place instead of an invented one (needs the network)

  node bin/terrain.js --place 46.54,12.137 --size S --name Cortina --out out/cortina

  --place   latitude,longitude of the middle. --size S 5 km | M 10 km | L 15 km. Works with --want too
  --name    how to call it

One thing at a time: only what you ask for is made, so it is quicker

  node bin/terrain.js --type mountains --seed 12 --want rivers,rain --format geojson,png --out out/alps

  --want    comma list from --list, or: map (everything) | heatmaps | graphs
            code is the whole map in one JavaScript file: --want code
  --list    prints everything that can be asked for, and its formats
  --format  heatmaps: png,png16,asc,csv,json,raw   graphs: json,geojson,csv   model: glb   code: js   (default png, json)
  --area    x0,y0,x1,y1 in metres from the top left corner: only that piece
  --every   keep one cell every n                        (default 1)
  --wild    a land without people. Otherwise roads and towns are there, and pieces asked for at different times fit together`;
const a = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (!k.startsWith('--')) { console.error('Unexpected: ' + k + '\n\n' + HELP); process.exit(1); } a[k.slice(2)] = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true; }
if (a.help) { console.log(HELP); process.exit(0); }
if (a.list) { let g = ''; for (const [k, L] of Object.entries(T.LAYERS).sort((p, q) => p[1].kind < q[1].kind ? 1 : p[1].kind > q[1].kind ? -1 : 0)) { if (g !== L.kind) console.log('\n' + (g = L.kind).toUpperCase() + '  (' + L.formats.join(', ') + ')'); console.log('  ' + k.padEnd(12) + (L.name + (L.unit ? ', ' + L.unit : '')).padEnd(42) + L.about); } process.exit(0); }
const run = land => {
if (a.want) { try {
  const pick = a.format ? String(a.format).split(',') : [], every_ = new Set(Object.values(T.LAYERS).flatMap(L => L.formats)); for (const f of pick) if (!every_.has(f)) throw new Error('Unknown format "' + f + '". Use: ' + [...every_].join(', '));
  const r = T.request({ terrain: land, type: a.type || (a.word ? 'word' : 'mountains'), seed: +(a.seed || 1), size: a.size || 'M', width: +a.width || 0, height: +a.height || 0, cellSize: +a.cell || 0, word: a.word, plains: !!a.plains, riverArea: +a.rivers || 0, traffic: +a.traffic || 1, density: +a.density || 1, people: !a.wild, want: a.want, area: a.area ? String(a.area).split(',') : null, every: +a.every || 1 }), out = path.resolve(String(a.out || 'terrain')), index = { ...r.meta, area: a.area ? String(a.area).split(',').map(Number) : null, data: {} }; fs.mkdirSync(path.dirname(out), { recursive: true });
  for (const k in r.layers) { const L = r.layers[k], own = T.LAYERS[k].formats, use = pick.filter(f => own.includes(f)), files = (use.length ? use : [own[0]]).map(f => { const e = T.encode(L, f, b => zlib.deflateSync(b, { level: 6 })), n = out + '_' + k + '.' + e.ext; fs.writeFileSync(n, e.data); console.log('  ' + n); return path.basename(n); }); index.data[k] = L.kind === 'heatmap' ? { name: L.name, unit: L.unit, files, x: L.x, y: L.y, width: L.width, height: L.height, cellSize: L.cellSize, min: L.min, max: L.max, classes: L.classes || undefined } : L.kind === 'graph' ? { name: L.name, units: L.units, files, nodes: L.nodes.length, edges: L.edges.length } : { name: L.name, files }; }
  fs.writeFileSync(out + '_index.json', JSON.stringify(index, null, 1)); console.log('  ' + out + '_index.json'); if (land) console.log(land.real.credits); console.log(`${land ? land.real.name || 'place' : r.meta.type + ' seed ' + r.meta.seed}: made ${r.meta.made}, ${r.meta.ms} ms`); process.exit(0);
} catch (e) { console.error('Error: ' + e.message); process.exit(1); } }
try {
  const t0 = Date.now(), t = land || T.generateTerrain({ type: a.type || (a.word ? 'word' : 'mountains'), seed: +(a.seed || 1), size: a.size || 'M', width: +a.width || 0, height: +a.height || 0, cellSize: +a.cell || 0, word: a.word, plains: !!a.plains, people: !!a.people, traffic: +a.traffic || 1, density: +a.density || 1, riverArea: +a.rivers || 0 });
  const out = path.resolve(String(a.out || 'terrain')), only = a.only ? String(a.only).split(',') : ['heightmap', 'water', 'relief', 'rivers', 'sheet', 'json', 'glb'], z = b => zlib.deflateSync(b, { level: 6 }), S = Math.max(1, Math.min(6, a.scale | 0 || 2)), files = [];
  fs.mkdirSync(path.dirname(out), { recursive: true }); const put = (n, d) => { fs.writeFileSync(out + n, d); files.push(out + n); };
  if (only.includes('heightmap')) put('_heightmap16.png', T.heightmapPNG(t, z)); if (only.includes('water')) put('_water.png', T.waterPNG(t, z));
  for (const s of ['relief', 'rivers', 'sheet']) if (only.includes(s)) put('_' + s + '.png', T.imagePNG(T.render(t, { style: s, scale: S }), z));
  if (only.includes('glb')) put('.glb', T.glb(t, a.step | 0 || (t.width > 700 ? 2 : 1)));
  if (only.includes('raw')) { const n = a.raw | 0 || 1025; put('_' + n + '.raw', T.raw16(t, n)); }
  if (only.includes('json')) put('.json', JSON.stringify({ type: t.type, seed: t.seed, width: t.width, height: t.height, cellSize: t.cellSize, widthMetres: (t.width - 1) * t.cellSize, lengthMetres: (t.height - 1) * t.cellSize, ...(t.real ? { place: t.real, metresAboveSea: t.datum } : {}), maxHeight: +t.maxHeight.toFixed(1), landShare: +t.landShare.toFixed(3), rivers: t.rivers, people: t.people, heights: Array.from(t.heights, v => Math.round(v * 10) / 10) }));
  if (land) console.log(land.real.credits); console.log(`${land ? land.real.name || 'place' : t.type + ' seed ' + t.seed}: ${((t.width - 1) * t.cellSize / 1000).toFixed(1)} x ${((t.height - 1) * t.cellSize / 1000).toFixed(1)} km, top ${(t.maxHeight + (t.datum || 0)).toFixed(0)} m, ${t.rivers.length} rivers, ${Date.now() - t0} ms`); files.forEach(f => console.log('  ' + f));
} catch (e) { console.error('Error: ' + e.message); process.exit(1); }
};
if (a.place) { const [lat, lon] = String(a.place).replace(/^\s*\(|\)\s*$/g, '').split(',').map(Number); if (!Number.isFinite(lat) || !Number.isFinite(lon)) { console.error('Error: --place wants latitude,longitude, for example 46.54,12.137'); process.exit(1); } if (['S', 'M', 'L', undefined].includes(a.size)) T.place({ lat, lon, size: a.size || 'M', name: a.name || '' }, s => console.log('  ' + s)).then(run, e => { console.error('Error: ' + e.message); process.exit(1); }); else { console.error('Error: a real place is S, M or L (5, 10 or 15 km)'); process.exit(1); } } else run(null);
