# realistic-terrain-js

Mountains, valleys and rivers that look real, because water carves them. Plain JavaScript with no dependencies: it runs in a browser or in Node, and does not need Unity or any other engine.

**[Open the 3D viewer](https://kingpaic.github.io/realistic-terrain-js/)** · **[Compare with real places](https://kingpaic.github.io/realistic-terrain-js/comparison.html)** · **[Read the maths](MATH.md)**

![A canyon being generated, step by step](examples/how_canyon.gif)

## Pictures

A city on a 100 km map, with its old centre, towers, parks, schools and playing fields:

![A coastal city with an old centre, towers and parks](examples/people_city.jpg)

An industrial estate at the edge of a town, next to the fields:

![An industrial estate between the town and the fields](examples/people_industry.jpg)

A small port:

![A town with a harbour](examples/people_port.jpg)

Fjords, with a village at the mouth of the river:

![Fjords in the 3D viewer](examples/viewer_fjords.jpg)

A 1000 km Amazon basin, where the forest is cleared along the roads:

![The Amazon type at 1000 km](examples/viewer_amazon_1000km.jpg)

A canyon:

![A canyon in the 3D viewer](examples/viewer.jpg)

The relief and the heightmap you can export:

![Mountains: relief and heightmap](examples/mountains_sheet.png)

## Try it

Open `index.html` in a browser for a 3D view with download buttons and a bar that replays how the map took shape, step by step, or use the command:

```
node bin/terrain.js --type mountains --seed 8 --size L --out out/alps
```

| File | What it is |
|---|---|
| `_heightmap16.png` | 16-bit heightmap, black = sea, white = highest point |
| `_water.png` | water map, same pixels as the heightmap: 0 = land, 128 = sea, lakes and wide rivers, 255 = river courses |
| `_rivers.png` | picture of where the rivers run |
| `_relief.png`, `_sheet.png` | shaded pictures, like the ones on this page |
| `.glb` | 3D model in metres (Blender, Unity, Unreal, three.js) |
| `.json` | heights in metres, and each river as a list of points with its drainage area |
| `_1025.raw` | with `--only raw`: heightmap for a Unity Terrain |

Types: `mountains`, `hills`, `coast`, `continent`, `pangea`, `islands`, `fjords`, `canyon`, `atoll`, `amazon`, and `word`, which turns each letter into an island:

![A word made of islands](examples/viewer_word.jpg)

Sizes: `S` 5 km, `M` 10 km, `L` 15 km, `100km` (110 m cells) and `1000km` (1 km cells). Every type exists at every size. On the two big sizes the map holds the whole story: rivers start in the mountains that feed them and cross the map to the sea, islands come in groups of different kinds, atolls follow a chain from the tall young volcano to the bare coral ring.

### Roads and towns

![A country town among fields and woods](examples/people_town.jpg)

![A motorway interchange among the fields](examples/people_interchange.jpg)

![A farm with greenhouses](examples/people_farm.jpg)

Cities and roads on a 1000 km map:

![A city on a 1000 km map](examples/people_1000km_city.jpg)

Tick **Roads and towns** in the viewer, or add `--people`, and the finished map gets roads, bridges, tunnels, towns and villages. It is off by default and never changes the map underneath, apart from the cuts and banks of the roads. `--traffic 0.3`, `1` or `4` sets how busy the place is, and `--density 0.4`, `1` or `5` how many towns there are: with little traffic the roads go round the hills, with a lot a motorway with viaducts and tunnels pays for itself. The `.glb` and the pictures include them, the `.json` lists them. The land around them is used too: ploughed fields, vineyards and farms on the plains, woods on the steep ground, industry near the main roads, parks and schools among the houses. How it decides, and how it compares with real places: [MATH.md](MATH.md#roads-and-towns).

## From code

```js
const { generateTerrain } = require('./src/index.js');
const t = generateTerrain({ type: 'mountains', seed: 8, size: 'M' });
// t.heights: Float32Array of metres, t.width x t.height, sea <= 0
// t.rivers:  [{ order, points: [[x, y, upstreamKm2, metres], ...] }]
// t.flow:    km2 of land draining through each cell
// t.place: the real place the ground is copied from; t.rock: per cell, index in ROCKS (name, density in t/m3); t.plants: 0 bare to 1 dense; t.colour: rgb
// with steps: true, t.steps: [{ label, width, height, cellSize, heights }, ...], how the map took shape
```

## How it works

At its heart is one equation: land rises at speed $U$, and rivers cut it faster where more water gathers ($A$, upstream area) and where they are steeper ($S$):

```math
\frac{\partial z}{\partial t} = U - K\,A^{0.45}\,S
```

[MATH.md](MATH.md) explains it in full: how it is solved, the landslides, glaciers, canyon layers and meanders, and what is still off.

Press Play and rain falls on the land while it takes shape: a shallow water simulation on the graphics card shows where the water gathers, brown where it cuts hardest. It is there to look at and never changes the map. The Rain button does the same on any single step.

The sea, lakes and rivers have a moving surface: ripples, the sky and the surrounding mountains mirrored in them, colour that darkens away from the shore, and foam on the shore of the small maps. Rivers run downstream, with white water where the bed is steep. The map has no sea floor, so that depth is guessed from the distance to land. Untick Moving water to save power; it also stops by itself on a slow graphics card.

The animations at the top, and the bar in the viewer, show real stages of the generator: every erosion step is an actual one, while the frames between one later stage and the next (canyon walls, ice, sea, beaches) are blended.

1. A plan says where the land, the ranges and the lowlands are.
2. The land rises while rivers cut it. Erosion follows the stream power law (area^0.45 x slope), solved implicitly from the mouth upwards.
3. The nodes of the grid are shifted at random, so ridges and rivers do not line up with it.
4. Slopes that are too steep slide; each type then adds its own shaping: U-shaped glacial valleys, a plateau cut from below through rock layers for canyons, valleys drowned by the sea and beaches for coasts, plains that bury the feet of hills, volcanoes with craters among the islands.

The measures used for tuning (slopes, spectrum, stream density, valley shape) came from real elevation data. `comparison.html` shows some of those places next to generated maps. A generated map is not a copy of the place: it is an invented one of the same kind. Heights above, shaded relief below; in each pair the real place is on the left.

The page looks like this:

![The comparison page](examples/comparison.jpg)

Canyonlands (Utah) and a generated `canyon`; Euganean Hills (Italy) and generated `hills`:

![Canyonlands and Euganean Hills next to generated maps](examples/comparison_inland.png)

Cinque Terre (Italy) and a generated `coast`; Lofoten (Norway) and generated `fjords`:

![Cinque Terre and Lofoten next to generated maps](examples/comparison_coast.png)

How many measures fall inside the range of the real places of that type (typical value of 9 seeds, `M` maps):

| Type | Inside the real range |
|---|---|
| `coast` | 14 of 15 |
| `fjords` | 12 of 15 |
| `islands` | 11 of 15 |
| `hills` | 11 of 13 |
| `canyon` | 10 of 13 |

The real places are few for each type (2 to 5), so the ranges are narrow and only indicative.

`index.html` is one self-contained file, built from `src/` with `node build.js`: run it again after changing the code.

## Limits

- Tuned on real data for maps 5 to 15 km wide with peaks up to 650 m. The 100 km and 1000 km sizes were compared with 17 real places on a few seeds per type: coasts, islands and mountains mostly fall within or near the range of the real places. Known gaps: canyons have too much flat ground and too much relief between plateau and floor, fjord slopes are too gentle, and the 1000 km Amazon plain is lower than the real one.
- Rock and plant colours use the real shares of one of those places, shown as `t.place`. Where each rock goes follows the hardness used by the erosion; it is not a geological map. On small maps the real height bands are squeezed to fit lower peaks.
- On those sizes pictures and the 3D view draw the heights taller than they are, or the ranges would look flat. The files keep the true metres.
- The sea floor is a plain smooth ramp.
- Close to the camera the viewer smooths the surface and adds a fine grain, a few tiles at a time. This is only for looking: the files keep the original cells.
- With `--plains`, and for islands and fjords at 100 km and above, an older and less realistic model is used. `hills` and `coast` ignore `--plains` and exist only up to `L`.
- Roads and towns copy Italian hill country. The outskirts of towns are emptier than the real ones measured, and mountain motorways use more viaducts and fewer tunnels. They make an M map take about 5 to 20 s in total. A 100 or 1000 km map with houses takes about one to two minutes; the viewer works in the background and stays usable. At 1000 km towns and roads are drawn 8 times larger than life, so one building stands for a whole block, and there are no tunnels.
- Rivers are still too steep at the top and too flat at the bottom.
- An `L` map takes about 3 to 10 s, the big sizes 10 to 40 s.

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
