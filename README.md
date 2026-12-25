# realistic-terrain-js

**A terrain simulator.** Give it a type of land and a number, and it simulates how that land forms: the ground rises, rivers cut it, ice and frost break the peaks. On the finished land it can then plan roads and build towns. You get heightmaps, rivers, 3D models and a road network to use in games, films or studies.

The same number always gives the same land. Plain JavaScript with no dependencies: it runs in a browser or in Node, and needs no game engine.

**[Try it in the browser](https://kingpaic.github.io/realistic-terrain-js/)** · **[How to use the viewer](VIEWER.md)** · **[How it works, without the maths](HOW-IT-WORKS.md)** · **[The maths](MATH.md)** · **[Compare with real places](https://kingpaic.github.io/realistic-terrain-js/comparison.html)**

> 🏔️ **Land** → 🧊 **Refining** → 🛣️ **Roads** → 🏘️ **Towns** → 🚗 **Visit it**
>
> Most generators stack layers of noise to make lumpy hills. Here noise only decides where the earth pushes up and how hard the rock is: the rest is grown by simulating nature and people. Open the *How it works* boxes below, or read [the whole story without the maths](HOW-IT-WORKS.md).

> [!WARNING]
> **Above 15 km the simulation is not that accurate.** Up to 15 km there is one height every 25 m. A 100 km map has one about every 111 m and a 1000 km map one every km, so small valleys, ridges and streets cannot exist there and the shapes are only a rough likeness. For realistic land use sizes `S`, `M` or `L` (5, 10 and 15 km).

## 🏔️ 1. The land forms

The simulation starts from almost flat ground. It rises, rain gathers into rivers, and the rivers cut valleys: deeper where more water flows and where the bed is steeper. Every type of land has its own history. A canyon is a plateau of hard and soft layers, cut from below:

![A canyon forming](examples/how_canyon.gif)

A mountain range is a slow race between uplift and rivers:

![A mountain range rising while rivers cut it](examples/gen_1_land.gif)

There are eleven types: `mountains`, `hills`, `coast`, `continent`, `pangea`, `islands`, `fjords`, `canyon`, `atoll`, `amazon`, and `word`, which turns letters into islands. Maps go from 5 km to 1000 km across; the realistic ones are those up to 15 km.

<details>
<summary><b>💡 How it works: rivers against mountains</b></summary>

**⚔️ Rivers against mountains**

Two forces play tug-of-war:

| Force | What it does |
|---|---|
| ⬆️ **Uplift** | pushes the ground up and builds the ranges |
| 💧 **Erosion** | flowing water carves it back down |

The more water gathers in a spot, the more power it has to cut the rock. That is why mountain streams are steep and narrow, while rivers near the sea are wide and flat.

**🧭 Finding the way to the sea**

Before water can carve anything, it needs to know where to go:

1. The system starts at the sea and works upward, filling every trapped puddle, so each drop of rain has a clear path downhill.
2. Each spot looks at its 8 neighbours and sends its water down the steepest drop.
3. Following those paths tells how much land drains into each spot, and so the size of every stream and river.

**⚡ Working fast, looking natural**

- **Smart shortcuts.** Instead of tiny time steps that take forever, a clever method jumps ahead in big leaps and stays stable.
- **Big picture first.** The main valleys are carved on a rough map. Then the map gets finer and the water runs again, to carve the small gullies.
- **Hiding the grid.** Computer maps are made of squares, which can make ridges look too straight. Every point is nudged a little at random, so rivers and ridges bend naturally.
- **Landslides and creep.** A slope that is too steep slides until it rests at a natural angle. A gentle smoothing then rounds the sharpest edges, as slow-moving soil does over centuries.

</details>

## 🧊 2. The land is refined

| | |
|---|---|
| ![Red desert ground with green only along the river](examples/new_canyon.jpg) | ![A beach in a bay, with a stream reaching the sea](examples/new_beach.jpg) |
| 🌵 **Plants follow the climate**: scrub and junipers in a canyon, green only by the water. Going up a mountain: mixed woods, firs and pines, dwarf shrubs, meadow, rock, snow. [Checked with real weather stations and satellite maps](MATH.md#checked-against-real-data) | 🏖️ **Beaches follow the waves**: sand gathers in the sheltered bays |

Steep slopes slide, valleys get their floors, coasts their beaches. High up, glaciers dig bowls and round valleys, frost splits the rock into walls and towers, and scree piles up below. Melt water feeds the streams. Then the ground gets its cover, by height and slope: fields and woods, pasture, scree, bare rock, snow.

![Glaciers and frost carving the high mountains, then the woods](examples/gen_2_refine.gif)

![The finished range](examples/new_mountains.jpg)

Water stops where the ground lets it. Streams fall from hanging valleys, old glaciers leave lakes behind their moraines, farmers dig ponds, and small streams run half dry. A dam is built only where a large town is near and a short wall closes a deep valley. [How it is decided](MATH.md#lakes-and-waterfalls)

![A waterfall over a wall of rock](examples/new_waterfall.jpg)

| Mountain lake | Dam and its lake | Farm pond |
|---|---|---|
| ![A lake between bare rock and snow](examples/new_lake.jpg) | ![A dam across a narrow valley, a village on the shore](examples/new_dam.jpg) | ![A pond among fields and trees](examples/new_pond.jpg) |

Every map has its own climate, to look at in the viewer under **Show → Climate**:

| Rain and snow | Temperature |
|---|---|
| ![Map of the rain, more on the side facing the wind](examples/climate_view_rain.jpg) | ![Map of the temperature, coldest on the crest](examples/climate_view_temperature.jpg) |

![Firs end, shrubs go on, then meadow, rock and snow](examples/new_belts.jpg)

<details>
<summary><b>💡 How it works: every landscape, the same physics</b></summary>

Every type of land uses the same water-carving engine, with a few rules of its own:

| Land | What makes it special |
|---|---|
| 🌾 **Valley floors** | rivers carve slightly curved floors that widen as the river grows |
| 🌿 **Hills** | extra soil smoothing makes broad, rolling slopes; sometimes sediment buries the low ground and a few lone hills poke through |
| 🏖️ **Coasts** | a full landscape is carved first and flooded later, so bays are drowned valleys; then waves cut the headlands into cliffs and carry the sand into the bays, where it stays as beaches |
| 🏝️ **Islands** | the peaks of a flooded landscape, or young volcanic cones with craters that rain has hardly touched |
| 🧊 **Fjords** | ice widens the river valleys into deep **U shapes**, with sharp ridges where two glaciers meet; then the sea moves in |
| 🏜️ **Canyons** | a hard, flat plateau is sliced by one big river; layers of hard and soft rock make matching cliffs and ledges on both sides |
| 〰️ **Meanders** | big lowland rivers swing in lazy S-curves across the plains |
| 🏔️ **High mountains** | glaciers carve round-bottomed beds and feed the rivers with melt water, frost cracks the rock into walls and clefts, and loose scree piles up below |

</details>

## 🛣️ 3. The roads are laid

Towns are placed where people would settle: gentle ground, near water, at a crossing. Roads then join them along the cheapest way, counting digging, banks, bridges, tunnels and the time of everyone who will travel. The busiest come first: motorway (red), main roads (orange), local roads (yellow), lanes (white).

![Roads laid from the busiest to the smallest](examples/gen_3_roads.gif)

The result is a real network, with junctions, lengths, travel times and traffic, and you can download it:

![The road network as a graph](examples/new_graph.jpg)

<details>
<summary><b>💡 How it works: a road is a budget</b></summary>

**📍 Where people settle**

Every spot gets a score for how good it is to live there. Flat, low ground near a river or the coast scores highest, with a bonus for hilltops. The best spot becomes the largest town, the next best the second, and so on: a few big centres and many small villages.

**🛣️ Deciding what to build**

Traffic between two towns depends on how big they are and how far apart. The system then plans like an engineer with a budget:

| 💰 What it costs | ⏱️ What it saves |
|---|---|
| flat ground is cheap, bridges and tunnels are dear | fuel, wear and the time of every driver, over 30 years |

So a quiet lane winds around a hill to stay cheap, while a busy motorway goes straight through it in a tunnel. Then the height of the road is worked out along the way, so it neither bumps over every dip nor floats across the valley. Wherever a road meets a river, there is a bridge.

**🔀 Junctions and streets**

- Ordinary roads bend to meet at right angles, with rounded corners.
- Motorways never get a simple crossroads. Where there is flat room they get a real interchange, with a bridge, roundabouts and ramps.
- Town streets grow outwards 10 metres at a time. They follow the slope, the main road and the streets already there, and stop at water, houses or cliffs.

</details>

## 🏘️ 4. The towns are built

Streets and houses grow from the centre outwards, dense at first and then with gardens. Houses are built the way of the place: chalets in the Alps, coloured boards in Norway, earth and flat roofs in the canyon, stilts in Tahiti and the Amazon. Land is shared out as in a town plan: old centre, housing, industry, services, parks. Fields go on the good flat ground, woods on the slopes.

![A town growing along its roads, then the fields](examples/gen_4_buildings.gif)

![The finished town and its valley](examples/new_streets.jpg)

<details>
<summary><b>💡 How it works: who goes where in a town</b></summary>

| Where | What you find |
|---|---|
| 🏛️ **Centre** | dense old streets, squares, schools and parks |
| 🏭 **Outskirts** | industry, on flat ground near main roads and junctions |
| 🚜 **Countryside** | a patchwork of fields where it is flat, woods where it is steep |

</details>

## 🚗 5. You go and see it

Drive from town to town, or drop a walker anywhere on the map.

![A fjord village of coloured wooden houses, with a pond](examples/new_houses.jpg)

![Driving into a generated town](examples/new_ride.gif)

![Walking in a town](examples/new_walker.jpg)

## 🔍 Is it realistic?

The measures used for tuning (slopes, spectrum, stream density, valley shape) came from real elevation data. `comparison.html` shows some of those places next to generated maps. A generated map is not a copy of the place: it is an invented one of the same kind. Heights above, shaded relief below; in each pair the real place is on the left.

### Climate: real places and the model

![Rain and temperature of four real places: climate map on the left of each pair, this model on the right](examples/climate_real_vs_model.jpg)

The climate model run on the real relief of four places, next to the CHELSA climate map. Temperature is close (0.4 to 1.1 °C on average). Rain finds the wet and the dry side, but is too low in Norway and the Alps. All the numbers, also against weather stations and satellite: [MATH.md](MATH.md#checked-against-real-data).

### Land forms: real places and generated maps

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

## Use it from the command line

```
node bin/terrain.js --type mountains --seed 8 --size L --out out/alps
```

| File | What it is |
|---|---|
| `_heightmap16.png` | 16-bit heightmap, black = sea, white = highest point |
| `_water.png` | water map, same pixels as the heightmap: 0 = land, 128 = sea, lakes and wide rivers, 255 = river courses |
| `_rivers.png` | picture of where the rivers run |
| `_relief.png`, `_sheet.png` | shaded pictures |
| `.glb` | 3D model in metres (Blender, Unity, Unreal, three.js) |
| `.json` | heights in metres, and each river as a list of points with its drainage area |
| `_1025.raw` | with `--only raw`: heightmap for a Unity Terrain |

Types: `mountains`, `hills`, `coast`, `continent`, `pangea`, `islands`, `fjords`, `canyon`, `atoll`, `amazon`, and `word`, which turns each letter into an island.

Sizes: `S` 5 km, `M` 10 km, `L` 15 km, `100km` (110 m cells) and `1000km` (1 km cells). Every type exists at every size.

### Roads and towns

Choose how much in the viewer under **Roads and towns** (normal is on from the start), or add `--people` on the command line, and the finished map gets roads, bridges, tunnels, towns and villages. On the command line it is off by default. It never changes the map underneath, apart from the cuts and banks of the roads. `--traffic 0.3`, `1` or `4` sets how busy the place is, and `--density 0.4`, `1` or `5` how many towns there are: with little traffic the roads go round the hills, with a lot a motorway with viaducts and tunnels pays for itself. The `.glb` and the pictures include them, the `.json` lists them. The land around them is used too: ploughed fields, vineyards and farms on the plains, woods on the steep ground, industry near the main roads, parks and schools among the houses. How it decides, and how it compares with real places: [MATH.md](MATH.md#roads-and-towns).

## Use it from code

```js
const { generateTerrain } = require('./src/index.js');
const t = generateTerrain({ type: 'mountains', seed: 8, size: 'M' });
// t.heights: Float32Array of metres, t.width x t.height, sea <= 0
// t.rivers:  [{ order, points: [[x, y, upstreamKm2, metres], ...] }]
// t.flow:    km2 of land draining through each cell
// t.lakes, t.falls: lakes (kind: 'lake', 'reservoir' or 'pond') and waterfalls; leave them out with lakes: false, falls: false, dams: false
// t.place: the real place the ground is copied from; t.rock: per cell, index in ROCKS (name, density in t/m3); t.plants: 0 bare to 1 dense; t.colour: rgb
// with steps: true, t.steps: [{ label, width, height, cellSize, heights }, ...], how the map took shape
```

## Limits

- Tuned on real data for maps 5 to 15 km wide with peaks up to 650 m. The 100 km and 1000 km sizes were compared with 17 real places on a few seeds per type: coasts, islands and mountains mostly fall within or near the range of the real places. Known gaps: canyons have too much flat ground and too much relief between plateau and floor, fjord slopes are too gentle, and the 1000 km Amazon plain is lower than the real one.
- Rock and plant colours use the real shares of one of those places, shown as `t.place`. Where each rock goes follows the hardness used by the erosion; it is not a geological map. On small maps the real height bands are squeezed to fit lower peaks.
- On those sizes pictures and the 3D view draw the heights taller than they are, or the ranges would look flat. The files keep the true metres.
- High walls make peaks up to about 800 m on the small maps. They exist for `mountains`, `fjords`, `continent`, `pangea` and `word` up to 100 km, not on 1000 km maps. Set `crags: false` in code to leave them out.
- The sea floor is a plain smooth ramp.
- Close to the camera the viewer smooths the surface and adds a fine grain, a few tiles at a time. This is only for looking: the files keep the original cells.
- With `--plains`, and for islands and fjords at 100 km and above, an older and less realistic model is used. `hills` and `coast` ignore `--plains` and exist only up to `L`.
- The plan of roads and towns copies Italian hill country everywhere; only the look of the houses changes with the place. The outskirts of towns are emptier than the real ones measured. They make an M map take about 5 to 20 s in total. A 100 or 1000 km map with houses takes about one to two minutes; the viewer works in the background and stays usable. At 1000 km towns and roads are drawn 8 times larger than life, so one building stands for a whole block, and there are no tunnels.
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
