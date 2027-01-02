---
name: realistic-terrain
description: Generates realistic mountains, hills, coasts, islands, fjords, canyons, atolls, meandering river plains, or a word made of islands, or copies a real place with its houses and roads from OpenStreetMap, with heights and river courses, using simulated erosion. Use when the user wants a heightmap, a terrain or mountain 3D model (GLB), a relief picture, river paths, or terrain for Unity, Unreal, Blender or a web page.
---

# Realistic terrain

Plain JavaScript; needs only Node 18 or later. Run from this skill's folder:

```
node bin/terrain.js --type mountains --seed 8 --size M --out <folder>/<name>
```

It writes, next to each other: `_heightmap16.png` (16-bit, 0 = sea, white = top), `_water.png` (0 = land, 128 = sea and wide water, 255 = rivers), `_relief.png` (coloured, shaded), `_rivers.png`, `_sheet.png` (relief above heightmap), `.glb` (3D model, metres, Y up) and `.json` (heights in metres, rivers).

- **Types:** `mountains`, `hills`, `coast` (a stretch of mainland shore), `continent` (a whole landmass), `pangea`, `islands`, `fjords`, `canyon`, `atoll`, `amazon`, `word` (add `--word TERRA`: one island per letter, A to Z).
- **Sizes:** S 5 km, M 10 km, L 15 km wide, 25 m per cell. Also `--size 100km` (111 m cells, 28 m on slopes in `t.finer`) and `--size 1000km` (1 km cells, 250 m on slopes), every type, one to two minutes each; their pictures draw heights taller than real, the files keep true metres. Or `--width 512 --height 512 --cell 10`; keep such maps between 3 and 20 km wide.
- **Roads and towns:** `--people` adds roads, bridges, tunnels, towns, villages, farms, fields and woods (off by default); `--traffic 0.3|1|4` for quiet, normal or busy; `--density 0.4|1|5` for few, normal or five times as many towns. Listed under `people` in the JSON.
- **One thing at a time:** `--want rain,rivers --format png,geojson` makes only that, sooner. `--list` prints the 16 heatmaps, 9 graphs and whole-map formats; `--area x0,y0,x1,y1` in metres, `--every n`, `--wild` without people. `--want code` writes the whole map as one JavaScript file with heights, heatmaps, graphs and a mesh.
- **A real place:** `--place 46.54,12.137 --size S --name Cortina` copies true heights, houses, roads, rivers and woods (S, M or L; needs the network, no account). Keep the printed credits with anything you share: the map data is © Overture Maps Foundation and OpenStreetMap contributors, ODbL.
- **Fewer files:** `--only heightmap,relief`. Also `--step 2` for a lighter model, `--scale 3` for bigger pictures, `--plains` for flat building sites (not for `hills` and `coast`; canyon, islands and fjords then use an older, less realistic model).
- **Unity:** `--only raw --raw 1025` writes a square 16-bit little-endian RAW. Import it with Terrain Settings > Import Raw, and set the terrain width, length and height to `widthMetres`, `lengthMetres` and `maxHeight` from the JSON.
- `node bin/terrain.js --help` lists everything.

After a run, open `_sheet.png` and show it to the user. The same seed and type give the same map, so change `--seed` for a different one.

## From code

```js
const { generateTerrain, glb, render, imagePNG } = require('./src/index.js');
const t = generateTerrain({ type: 'islands', seed: 4, size: 'M' });
t.heights[y * t.width + x];   // metres; the sea is <= 0
t.rivers[0].points;           // [[x, y, upstream km2, metres], ...] from the source to the mouth
// one thing at a time: request({ type, seed, size, want: ['rain', 'rivers'] }).layers, then encode(layer, 'png' | 'geojson' | ...)
```
