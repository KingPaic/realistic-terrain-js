# realistic-terrain-js

Mountains, valleys and rivers that look real, because water carves them. Plain JavaScript with no dependencies: it runs in a browser or in Node, and does not need Unity or any other engine.

**[Open the 3D viewer](https://kingpaic.github.io/realistic-terrain-js/)** · **[Compare with real places](https://kingpaic.github.io/realistic-terrain-js/comparison.html)** · **[Read the maths](MATH.md)**

![The 3D viewer](examples/viewer.jpg)

![Mountains: relief and heightmap](examples/mountains_sheet.png)

## Try it

Open `index.html` in a browser for a 3D view with download buttons, or use the command:

```
node bin/terrain.js --type mountains --seed 8 --size L --out out/alps
```

| File | What it is |
|---|---|
| `_heightmap16.png` | 16-bit heightmap, black = sea, white = highest point |
| `_rivers.png` | where the rivers run |
| `_relief.png`, `_sheet.png` | shaded pictures, like the ones on this page |
| `.glb` | 3D model in metres (Blender, Unity, Unreal, three.js) |
| `.json` | heights in metres, and each river as a list of points with its drainage area |
| `_1025.raw` | with `--only raw`: heightmap for a Unity Terrain |

Types: `mountains`, `continent`, `pangea`, `islands`, `fjords`, `canyon`, `atoll`, `amazon`, and `word`, which turns each letter into an island:

![A word made of islands](examples/word_sheet.png)

1000 km continent (`--type continent --size 1000km --seed 4`):

![A 1000 km continent](examples/continent_1000km_relief.png)

Sizes: `S` 5 km, `M` 10 km, `L` 15 km, `100km` (110 m cells) and `1000km` (1 km cells; mountains, continent, pangea, islands and word only).

## From code

```js
const { generateTerrain } = require('./src/index.js');
const t = generateTerrain({ type: 'mountains', seed: 8, size: 'M' });
// t.heights: Float32Array of metres, t.width x t.height, sea <= 0
// t.rivers:  [{ order, points: [[x, y, upstreamKm2, metres], ...] }]
// t.flow:    km2 of land draining through each cell
```

## How it works

At its heart is one equation: land rises at speed $U$, and rivers cut it faster where more water gathers ($A$, upstream area) and where they are steeper ($S$):

```math
\frac{\partial z}{\partial t} = U - K\,A^{0.45}\,S
```

[MATH.md](MATH.md) explains it in full: how it is solved, the landslides, glaciers, canyon layers and meanders, and what is still off.

1. A plan says where the land, the ranges and the lowlands are.
2. The land rises while rivers cut it. Erosion follows the stream power law (area^0.45 x slope), solved implicitly from the mouth upwards, on a coarse grid first and then on finer ones.
3. The nodes of the grid are shifted at random, so ridges and rivers do not line up with it.
4. Slopes that are too steep slide; each type then adds its own shaping: U-shaped glacial valleys, rock layers for canyons, meanders and oxbow lakes.

The measures used for tuning (slopes, spectrum, stream density, valley shape) came from real elevation data. `comparison.html` shows some of those places next to generated maps:

![Grand Canyon next to a generated canyon](examples/comparison.jpg)

`index.html` is one self-contained file, built from `src/` with `node build.js`: run it again after changing the code.

## Limits

- Tuned on real data for maps 5 to 15 km wide with peaks up to 650 m. The 100 km and 1000 km sizes reuse the same erosion with more ranges and higher peaks; they were judged by eye, not measured against real data.
- On those sizes pictures and the 3D view draw the heights taller than they are, or the ranges would look flat. The files keep the true metres.
- The sea floor is a plain smooth ramp.
- An L map takes about 3 to 10 s, the big sizes 10 to 20 s.

## Use it as a Claude skill

This folder is also a skill: copy it to `~/.claude/skills/realistic-terrain`.

## Credits

The method comes from published work; the code was written from scratch.

- J. Braun, S. Willett, *A very efficient O(n), implicit and parallel method to solve the stream power equation*, Geomorphology, 2013.
- G. Cordonnier and others, [*Large Scale Terrain Generation from Tectonic Uplift and Fluvial Erosion*](https://hal.archives-ouvertes.fr/hal-01262376), Computer Graphics Forum, 2016.
- R. Barnes and others, *Priority-Flood*, Computers & Geosciences, 2014.

Similar projects worth a look: [StreamPowerErosion](https://github.com/H-Schott/StreamPowerErosion), [erosion](https://github.com/ctkrug/erosion). No code was taken from them.

## Licence

The code is MIT. The real elevation data in `comparison.html` has its own owners and terms: see [DATA-SOURCES.md](DATA-SOURCES.md).
