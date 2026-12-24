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
  --out     output path without extension                (default ./terrain)`;
const a = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (!k.startsWith('--')) { console.error('Unexpected: ' + k + '\n\n' + HELP); process.exit(1); } a[k.slice(2)] = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true; }
if (a.help) { console.log(HELP); process.exit(0); }
try {
  const t0 = Date.now(), t = T.generateTerrain({ type: a.type || (a.word ? 'word' : 'mountains'), seed: +(a.seed || 1), size: a.size || 'M', width: +a.width || 0, height: +a.height || 0, cellSize: +a.cell || 0, word: a.word, plains: !!a.plains, people: !!a.people, traffic: +a.traffic || 1, density: +a.density || 1, riverArea: +a.rivers || 0 });
  const out = path.resolve(String(a.out || 'terrain')), only = a.only ? String(a.only).split(',') : ['heightmap', 'water', 'relief', 'rivers', 'sheet', 'json', 'glb'], z = b => zlib.deflateSync(b, { level: 6 }), S = Math.max(1, Math.min(6, a.scale | 0 || 2)), files = [];
  fs.mkdirSync(path.dirname(out), { recursive: true }); const put = (n, d) => { fs.writeFileSync(out + n, d); files.push(out + n); };
  if (only.includes('heightmap')) put('_heightmap16.png', T.heightmapPNG(t, z)); if (only.includes('water')) put('_water.png', T.waterPNG(t, z));
  for (const s of ['relief', 'rivers', 'sheet']) if (only.includes(s)) put('_' + s + '.png', T.imagePNG(T.render(t, { style: s, scale: S }), z));
  if (only.includes('glb')) put('.glb', T.glb(t, a.step | 0 || (t.width > 700 ? 2 : 1)));
  if (only.includes('raw')) { const n = a.raw | 0 || 1025; put('_' + n + '.raw', T.raw16(t, n)); }
  if (only.includes('json')) put('.json', JSON.stringify({ type: t.type, seed: t.seed, width: t.width, height: t.height, cellSize: t.cellSize, widthMetres: (t.width - 1) * t.cellSize, lengthMetres: (t.height - 1) * t.cellSize, maxHeight: +t.maxHeight.toFixed(1), landShare: +t.landShare.toFixed(3), rivers: t.rivers, people: t.people, heights: Array.from(t.heights, v => Math.round(v * 10) / 10) }));
  console.log(`${t.type} seed ${t.seed}: ${((t.width - 1) * t.cellSize / 1000).toFixed(1)} x ${((t.height - 1) * t.cellSize / 1000).toFixed(1)} km, top ${t.maxHeight.toFixed(0)} m, ${t.rivers.length} rivers, ${Date.now() - t0} ms`); files.forEach(f => console.log('  ' + f));
} catch (e) { console.error('Error: ' + e.message); process.exit(1); }
