# realistic-terrain-js

**A terrain simulator.** Give it a type of land and a number, and it simulates how that land forms: the ground rises, rivers cut it, ice and frost break the peaks. On the finished land it can then plan roads, build towns and share out the work between them. You get heightmaps, rivers, 3D models and a road network to use in games, films or studies.

The same number always gives the same land. Plain JavaScript with no dependencies: it runs in a browser or in Node, and needs no game engine.

It can also **copy a real place**, up to 15 km wide, with its true heights, houses, roads, rivers and woods. [See how](#a-real-place)

**[Try it in the browser](https://kingpaic.github.io/realistic-terrain-js/)** · **[How to use the viewer](VIEWER.md)** · **[How it works, without the maths](HOW-IT-WORKS.md)** · **[The maths](MATH.md)** · **[Compare with real places](https://kingpaic.github.io/realistic-terrain-js/comparison.html)**

> 🏔️ **Land** → 🧊 **Refining** → 🛣️ **Roads** → 🏘️ **Towns** → 🧺 **Work** → 🚗 **Visit it**
>
> Most generators stack layers of noise to make lumpy hills. Here noise only decides where the earth pushes up and how hard the rock is: the rest is grown by simulating nature and people. Open the *How it works* boxes below, or read [the whole story without the maths](HOW-IT-WORKS.md).

![One picture for each type of land, with what shapes it](examples/types.gif)

**What you get**

- A **3D map** to fly over, drive through and walk in, and a view that replays how it formed.
- **2D maps**: a topographic one with height lines, the roads, the economy, and a heatmap for each kind of data.
- **Only what you ask for**: one heatmap or one graph, without making the whole map. [See the list](#one-thing-at-a-time)
- **The whole map in one JavaScript file**, that works alone in a page or in Node. [See how](#the-map-as-a-javascript-file)

![The viewer: types of land on the left, the map, and its history below](examples/viewer.jpg)

> [!WARNING]
> **The most realistic maps are those up to 15 km** (sizes `S`, `M` and `L`), with one height every 25 m everywhere. Maps of 100 km and 1000 km add points only where the land is steep: one every 28 m and every 250 m. Their plains, coasts and towns stay simpler, and they take a few minutes and a good computer. [How it works](#-big-maps-more-points-where-the-land-is-steep)

## 🏔️ 1. The land forms

The simulation starts from almost flat ground. It rises, rain gathers into rivers, and the rivers cut valleys: deeper where more water flows and where the bed is steeper. Every type of land has its own history. A canyon is a plateau of hard and soft layers, cut from below:

![A canyon forming](examples/how_canyon.gif)

A mountain range is a slow race between uplift and rivers:

![A mountain range rising while rivers cut it](examples/gen_1_land.gif)

In the viewer, press **Play** to see this for any map, chapter by chapter, with the rivers of each moment:

![The history of a map in the viewer, in the middle of the uplift](examples/viewer_steps.jpg)

There are eleven types, the ones in the pictures above. Maps go from 5 km to 1000 km across; the most realistic ones are those up to 15 km.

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
| ![A village on red ground, green only along the river](examples/new_canyon.jpg) | ![Small beaches in the bays between wooded headlands](examples/new_beach.jpg) |
| 🌵 **Plants follow the climate**: scrub and junipers in a canyon, green only by the water. Going up a mountain: mixed woods, firs and pines, dwarf shrubs, meadow, rock, snow. [Checked with real weather stations and satellite maps](MATH.md#checked-against-real-data) | 🏖️ **Beaches follow the waves**: sand gathers in the sheltered bays |

Steep slopes slide, valleys get their floors, coasts their beaches. High up, glaciers dig bowls and round valleys, frost splits the rock into walls and towers, and scree piles up below. Melt water feeds the streams. Then the ground gets its cover, by height and slope: fields and woods, pasture, scree, bare rock, snow.

![Glaciers and frost carving the high mountains, then the woods](examples/gen_2_refine.gif)

![The finished range](examples/new_mountains.jpg)

### 🔬 Big maps: more points where the land is steep

A plain looks the same with few points or many. A mountain does not: with a point every 111 m its gullies and side valleys are lost. So a map of 100 km is made twice. First the whole land, coarse. Then the slopes are measured, and where the ground is steep rain runs over it once more, on points four times closer.

| One point every 111 m | The same place with dynamic density |
|---|---|
| ![Shaded relief of a mountain valley, blurred, with few shapes](examples/density_before.jpg) | ![The same valley with gullies, ridges and side valleys](examples/density_after.jpg) |
| ![The same kind of valley in 3D: one smooth slope](examples/density_view_before.jpg) | ![In 3D, with crests and side valleys on the slope](examples/density_view_after.jpg) |

White: the points every 111 m, kept everywhere. Orange: the added ones, every 28 m. The flat valley floor does not need them:

![A flat valley floor with few points and the slopes around it with many](examples/density_points.jpg)

On a map of 1000 km the added points are 250 m apart, and near the camera 31 m. Compared with real mountains, the new ground is closer in the small shapes and as good in the large ones. [The story without the maths](HOW-IT-WORKS.md#-big-maps-look-twice-where-it-is-steep) · [The maths and the numbers](MATH.md#dynamic-density)

### 💧 Lakes, falls and rivers

Water stops where the ground lets it. Streams fall from hanging valleys and dig a pool below, old glaciers leave lakes behind their moraines, farmers dig ponds, and some of the small streams are dry beds of stones. Then the rivers dig their beds once more, and steep banks slide until they rest. A dam is built only where a large town is near and a short wall closes a deep valley. [How it is decided](MATH.md#lakes-and-waterfalls)

![A waterfall over a wall of rock](examples/new_waterfall.jpg)

| Mountain lake | Dam and its lake | Farm pond |
|---|---|---|
| ![A small lake in the woods, its stream running out under a bridge](examples/new_lake.jpg) | ![A dam across a narrow valley, a village on the shore](examples/new_dam.jpg) | ![A pond among fields and trees](examples/new_pond.jpg) |

Every map has its own climate, to look at in the viewer under **View → Maps**:

| Rain and snow | Temperature |
|---|---|
| ![Map of the rain, more on the side facing the wind](examples/climate_view_rain.jpg) | ![Map of the temperature, coldest on the crest](examples/climate_view_temperature.jpg) |

![Woods in the valley, then meadow, rock and snow](examples/new_belts.jpg)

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

**💧 Lakes, falls and one last erosion**

1. **Lakes.** In the mountains a glacier dug a hollow and left a rim of stones. The computer looks along the streams for such places, fills them up to the rim, and drops every one that would spill over the side.
2. **Ponds.** Farmers dig them into a gentle slope, a little lower than the meadow around. No dyke, no square corners.
3. **Waterfalls.** They stand where a side valley hangs above the main one, or where hard rock lies on soft. The falling water digs a pool below: the higher the fall, the larger the pool.
4. **One more erosion.** Lakes and falls changed the ground, so the streams dig their beds once more, from the top down to the sea. Where they cut too steep, the banks slide. Earth opens wide and soft, hard rock keeps its gorge.

Streams start thin. When two meet, their water adds up, so the river below is wider, but not twice as wide: it is also deeper and faster.

</details>

## 🛣️ 3. The roads are laid

Towns are placed where people would settle: gentle ground, near water, at a crossing. Roads then join them along the cheapest way, counting digging, banks, bridges, tunnels and the time of everyone who will travel. The busiest come first: motorway (red), main roads (orange), local roads (yellow), lanes (white).

The result is a real network, with junctions, lengths, travel times and traffic, and you can download it:

![The road network as a graph](examples/new_graph.jpg)

Buses then run on these roads, with lines and stops placed as in twelve real towns: a stop about every 280 m, just past a junction, and more lines in larger towns. [How it is decided](MATH.md#buses)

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

![Roads first, then a town growing from its centre, then the fields](examples/gen_4_buildings.gif)

![The finished town among its fields and hills](examples/new_streets.jpg)

A town that grows by a river crosses it, with bridges farther apart where the river is wide:

![A town on both sides of a river](examples/new_river_town.jpg)

Larger towns get a ring road with trees around the old centre, and regular streets outside it:

![An old centre inside its ring of trees, regular streets outside](examples/new_city.jpg)

<details>
<summary><b>💡 How it works: who goes where in a town</b></summary>

| Where | What you find |
|---|---|
| 🏛️ **Centre** | dense old streets, squares, schools and parks |
| 🏭 **Outskirts** | industry, on flat ground near main roads and junctions |
| 🚜 **Countryside** | a patchwork of fields where it is flat, woods where it is steep |

**🏙️ When a town becomes a city**

A village is a few houses along a road. As it grows, its shape changes:

- **An old town** keeps its narrow, tangled streets in the middle. Around them, where the walls once stood, runs a **ring road with trees**.
- **Outside the ring** the streets are straight and regular, planned block by block.
- **A big city** cannot fit everything in one centre, so new centres appear around the first.

</details>

### 🌆 Great cities, where the land can carry them

On maps of 100 km metropolises grow (on those of 1000 km they are symbols), with towers, suburbs, works and motorways. You do not choose where: the land does, from its climate, its flat ground and its water, the way real cities are spread over the Earth. The Info tab tells you why each one is there.

![From the whole city down to its towers](examples/cities.gif)

| A great city | An old town with new quarters around it |
|---|---|
| ![A great city by a river: towers, blocks, rows of houses and works](examples/city_great.jpg) | ![An old town with crooked streets, new regular quarters around it](examples/city_mixed.jpg) |

## 🧺 5. Everybody gets a job

The people need food, timber, stone, metal, power and a hospital. Each place does the work it does best with what nature gave it, and trades the rest with the others, until the area can supply itself. Quarries, mines, sawmills, wind farms and power stations are then built where they are needed.

![Land of each place coloured by its main work, with the trades between them](examples/new_economy.jpg)

<details>
<summary><b>💡 How it works: an area that supplies itself</b></summary>

**🧺 Who makes what**

When the towns are there, the computer asks a simple question: can these people live on what they make?

1. **Count what they need** in a year: food, timber, stone, bricks, metal, electricity, goods, hospitals and offices.
2. **Look at what nature put where**: good soil, grass, woods, fish, clay, ore, falling water, wind.
3. **Share out the work.** Every place does what it is *better at than the others*. A village with grass keeps cows, one near clay makes bricks, the largest town has the hospital.
4. **Let prices move.** When something is short its price goes up, so more people make it, until there is enough of everything for everybody.
5. **Build it.** Quarries, mines, sawmills, silos, wind turbines and power stations appear near what they use, with a lane to the road.

No clay nearby? Then cement is burnt from any rock: it works, but takes more people. If the land is too poor for all, some leave.

</details>

## 🚗 6. You go and see it

Drive from town to town, or drop a walker anywhere on the map. The page works out how strong your computer or phone is and draws as much as it can handle: [how it adapts](VIEWER.md#weak-computers-and-phones).

![Coloured wooden houses on a fjord, with a stream reaching the sea](examples/new_houses.jpg)

![Driving into a generated town](examples/new_ride.gif)

![Walking in a town](examples/new_walker.jpg)

### 🦆 A hundred strange things

Somewhere by the lakes, in the woods and up in the mountains there are a hundred things that should not be there. Go close to one and a column of light marks it, with sparks around. Some are common, some uncommon, rare, epic or legendary: each rarity has its own colour and its own play of lights. Every one has a silly Italian name and a short story, also in English. *Paperotta Galleggiona* is "Queen of the ponds: whoever quacks first gets three wishes, all of them about bread". **Info** keeps the list of those you found.

![A giant's umbrella by a lake, under a column of white light](examples/strange_things.jpg)

![An epic one on a mountain meadow, with purple light and a fountain of sparks](examples/strange_epic.jpg)

![One hidden in a wood, seen between the trees](examples/strange_wood.jpg)

Every map hides at least one, and the same map always hides the same ones in the same places. In a real place the coordinates decide, so two people who copy the same valley find the same things.

### 🎨 The same land, another world

The viewer can draw any map, invented or real, in other styles: a **comic frontier** in ink and rust, a **fantasy** land with lit windows, floating islands and a castle, and a **neon night** of lit towers and wet streets. Same seed, same hills, roads and houses; other shapes, materials and light. [More about it](VIEWER.md#world-styles)

![The same map in the realistic, comic, fantasy and neon styles](examples/styles.gif)

| Comic frontier | Fantasy | Neon night |
|---|---|---|
| ![A town in the comic style](examples/style_comic_town.jpg) | ![The same town in the fantasy style](examples/style_fantasy_town.jpg) | ![The same town in the neon style](examples/style_neon_town.jpg) |
| ![A street in the comic style](examples/style_comic_street.jpg) | ![The same street in the fantasy style](examples/style_fantasy_street.jpg) | ![The same street in the neon style](examples/style_neon_street.jpg) |

## 🗺️ 7. You take the data

Every map can be read from above, with the values under the mouse:

![Topographic map with height lines, woods, rivers, roads and names](examples/new_map.jpg)

There are 16 heatmaps. Here temperature, rain, slope, plants, people and rivers of the same land:

![Six maps of the same land: temperature, rain, slope, plants, people, rivers](examples/new_data.jpg)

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
| `coast` | 12 of 15 |
| `fjords` | 11 of 15 |
| `islands` | 11 of 15 |
| `hills` | 9 of 13 |
| `canyon` | 9 of 13 |

The real places are few for each type (2 to 5), so the ranges are narrow and only indicative.

`index.html` is built from `src/` with `node build.js`. The first map is saved in `first-map.js` and `first-steps.js`, so the page opens on it at once; without them it is generated. After changing the code run `node build.js --first`, which makes all three again.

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

Sizes: `S` 5 km, `M` 10 km, `L` 15 km, `100km` (111 m cells, 28 m on slopes) and `1000km` (1 km cells, 250 m on slopes). Every type exists at every size.

### One thing at a time

Ask only for what you need. Only that part of the work is done: the rain or the rivers of a map come out about five times sooner than the full map with towns and economy.

```
node bin/terrain.js --type mountains --seed 12 --want rivers,rain --format geojson,png --out out/alps
```

| | What | Formats |
|---|---|---|
| **Heatmaps** | `height`, `natural` (before people), `slope`, `rock`, `hardness`, `soil`, `water`, `flow`, `temperature`, `rain`, `humidity`, `snow`, `vegetation`, `trees`, `zones` (town plan), `population` | `png`, `png16`, `asc`, `csv`, `json`, `raw` |
| **Graphs** | `rivers`, `lakes`, `falls`, `roads`, `streets`, `transit` (buses), `towns` (with trade), `buildings`, `resources` | `json`, `geojson`, `csv` |
| **Whole map** | `model` (3D), `code` (JavaScript) | `glb`, `js` |

`--want heatmaps`, `graphs` or `map` takes a whole group. `--area x0,y0,x1,y1` keeps one piece, in metres from the top left corner; `--every 4` keeps one cell in four; `--wild` leaves people out. `--list` prints everything with its units. Pieces asked for at different times belong to the same map and fit together.

### A real place

![Positano copied from the real one: houses, roads, beach and mountain](examples/real_place.jpg)

*Positano, Italy. Map data © OpenStreetMap contributors, Overture Maps Foundation, ODbL.*

![Pietra di Bismantova: a table of rock with vertical walls, paths along its rim and a town behind](examples/real_cliff.jpg)

*Pietra di Bismantova, Castelnovo ne' Monti, Italy. Same sources.*

In the viewer choose **Real place**, search a town or drag the little map under the frame, and press **Copy this place**. From the command line:

```
node bin/terrain.js --place 46.54,12.137 --size S --name Cortina --out out/cortina
```

| | Comes from |
|---|---|
| Heights, one every 25 m | [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/), measured from space and from planes |
| Every building, with its height, roof and colour when known | [Overture Maps](https://overturemaps.org/), which joins OpenStreetMap with houses recognised in photographs from above |
| Roads, footpaths, stairs, squares, parks, single trees, hedges, bridges, tunnels, rivers, lakes, cliffs, woods, fields, names | [OpenStreetMap](https://www.openstreetmap.org/copyright) |
| Temperature and rain | [Open-Meteo](https://open-meteo.com/) |

The result is a map like the others: drive, walk, heatmaps, graphs and every export work on it. `S`, `M` and `L` (5, 10 and 15 km) only. It needs the network and no account; the services receive the position you choose. GeoJSON graphs come out in true latitude and longitude.

- **Copied:** outline of every house with its courtyards, its height when known, roads and pavements, footpaths and stairs, squares and parks, the banks of wide rivers and docks, what is a bridge or a tunnel. Rotterdam, 15 km: 164,000 houses and 62,000 trees in about a minute.
- **Far away** a house is a plain box; windows, roofs, kerbs, lamps and steps come as you get closer.
- **Cliffs:** heights from space turn a vertical wall into a slope. Where the map draws the edge of a cliff, the wall is made to stand up again, and paths and houses drawn beside it go to its rim or to its foot, never on its face.
- **Roads as people build them:** the ground is cut and filled along each road, so it climbs gently and is flat from side to side. Beside a lake it runs on a low bank. Tracks of earth have no bridges: they stop at the water. Paths that would climb a rock face are left out, and so are houses on ground too steep to build on.
- **Streets kept free:** two archives never match perfectly, and an outline can end up on the asphalt. The house is moved beside the street, or the street gets as narrow as its houses say.
- **Guessed:** rows of trees along streets called avenue where nobody drew the trees, floors, roofs and walls that nobody wrote, how many people live there, rocks, plants, the depth of the water.
- **Left out:** railways, power lines, fine shapes of famous buildings.
- Heights from space sometimes include roofs and tree tops, so very built-up flat ground can come out a few metres too high.

> [!IMPORTANT]
> The map data is © OpenStreetMap contributors and Overture Maps Foundation, under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/), not under the MIT licence of this code. If you publish a map or a file made from a real place, keep the credits that come with it. If you publish the data itself, even changed, it must stay under the same licence.

### The map as a JavaScript file

`--want code`, or **Export → JavaScript file** in the viewer, writes one file that needs nothing else:

```js
const map = require('./alps_code.js');     // in a page: <script src="alps_code.js"></script>, then TerrainMap
map.at(1200, 800);                         // height in metres, at metres from the top left corner
map.at(1200, 800, 'vegetation');           // any heatmap
map.rivers.edges[0].points;                // the graphs: rivers, lakes, roads, transit, towns ...
const { positions, normals, colors, indices } = map.mesh(2);   // ready for three.js, one cell every 2
map.recipe;                                // what to give generateTerrain to make this land again
```

Heights in the file are within 1 cm of the originals on maps up to 15 km, and within a few centimetres on the largest.

### Roads and towns

Choose how much in the viewer under **Roads and towns** (normal is on from the start), or add `--people` on the command line, and the finished map gets roads, bridges, tunnels, towns and villages. On the command line it is off by default. It never changes the map underneath, apart from the cuts and banks of the roads. `--traffic 0.3`, `1` or `4` sets how busy the place is, and `--density 0.4`, `1` or `5` how many towns there are: with little traffic the roads go round the hills, with a lot a motorway with viaducts and tunnels pays for itself. The `.glb` and the pictures include them, the `.json` lists them. In the viewer an economy is added as well (`economy: true` in code). The land around them is used too: ploughed fields, vineyards and farms on the plains, woods on the steep ground, industry near the main roads, parks and schools among the houses. How it decides, and how it compares with real places: [MATH.md](MATH.md#roads-and-towns).

## Use it from code

```js
const { generateTerrain } = require('./src/index.js');
const t = generateTerrain({ type: 'mountains', seed: 8, size: 'M' });
// t.heights: Float32Array of metres, t.width x t.height, sea <= 0
// t.rivers:  [{ order, points: [[x, y, upstreamKm2, metres], ...] }]
// t.flow:    km2 of land draining through each cell
// t.lakes, t.falls: lakes (kind: 'lake', 'reservoir' or 'pond') and waterfalls; leave them out with lakes: false, falls: false, dams: false
// t.place: the real place the ground is copied from; t.rock: per cell, index in ROCKS (name, density in t/m3); t.plants: 0 bare to 1 dense; t.colour: rgb
// with people: true, t.people: places, roads, streets, buildings; with economy: true as well, t.economy: who makes what, and the trades
// t.people.transit: bus lines and stops
// with steps: true, t.steps: [{ label, width, height, cellSize, heights }, ...], how the map took shape
```

One thing at a time, from code:

```js
const T = require('./src/index.js');
const { layers } = T.request({ type: 'coast', seed: 7, size: 'M', want: ['rain', 'rivers'] });
layers.rain.data;               // Float32Array, layers.rain.width x layers.rain.height, mm a year
layers.rivers.edges;            // stretches with length, slope, width and flow
T.encode(layers.rivers, 'geojson').data;
```

A real place:

```js
const map = await T.place({ lat: 46.54, lon: 12.137, size: 'S', name: 'Cortina' });   // same shape as generateTerrain
map.datum;              // metres to add to map.heights to get the height above the sea
map.real.credits;       // to show wherever you use it
T.request({ terrain: map, want: ['rivers', 'buildings'] }).layers;
```

## Limits

- Tuned on real data for maps 5 to 15 km wide with peaks up to 650 m. The 100 km and 1000 km sizes were compared with 17 real places on a few seeds per type: coasts, islands and mountains mostly fall within or near the range of the real places. Known gaps: canyons have too much flat ground and too much relief between plateau and floor, fjord slopes are too gentle, and the 1000 km Amazon plain is lower than the real one.
- The finer ground of the big maps is for the 3D view and for code (`t.finer`). Exported heightmaps keep one height every 111 m or 1 km. Phones add half as many points per side, to save memory. Where a small stream of a 100 km map does not fit its valley it is left out.
- Rock and plant colours use the real shares of one of those places, shown as `t.place`. Where each rock goes follows the hardness used by the erosion; it is not a geological map. On small maps the real height bands are squeezed to fit lower peaks.
- On those sizes pictures and the 3D view draw the heights taller than they are, or the ranges would look flat. The files keep the true metres.
- High walls make peaks up to about 800 m on the small maps. They exist for `mountains`, `fjords`, `continent`, `pangea` and `word` up to 100 km, not on 1000 km maps. Set `crags: false` in code to leave them out.
- The sea floor is a plain smooth ramp.
- Close to the camera the viewer smooths the surface and adds a fine grain, a few tiles at a time. This is only for looking: the files keep the original cells.
- With `--plains`, and for islands and fjords at 100 km and above, an older and less realistic model is used. `hills` and `coast` ignore `--plains`.
- The plan of roads and towns copies Italian hill country on the small maps, and real great cities on those of 100 and 1000 km; only the look of the houses changes with the place. Roads and towns make an M map take about 5 to 20 s in total. A 100 or 1000 km map with houses takes about one to three minutes, more on a slow computer; the viewer works in the background and stays usable. At 1000 km towns and roads are drawn 8 times larger than life, so one building stands for a whole block, and there are no tunnels.
- Great cities make a 100 km map heavier: about 60,000 to 125,000 houses, and one to two more minutes to wait. They were not tried on a real phone. They have fewer streets and fewer, larger buildings than real ones, and the plan of a city (New York, Melbourne, Paris...) is chosen by rules with weights set by hand.
- The economy shares out work, not money: there are no wages and no transport costs. How good each way of working is, and how rich the deposits are, is our estimate.
- Rivers are still a little too steep at the top and too flat at the bottom, and high mountains have more small tops than real ones.
- Browsers and Node round some mathematical functions differently in the last digit. Between Node and Chrome the ground of the map we compared was identical, but a few houses and jobs differed. To pass on a map exactly, export it instead of sending the seed.
- An `L` map takes about 3 to 10 s, the big sizes one to two minutes even without towns.

## Use it as a Claude skill

This folder is also a skill: copy it to `~/.claude/skills/realistic-terrain`.

## Credits

The figures on roads, buses, bridges and houses were measured on data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.

How large a city gets was learnt from [GeoNames](https://www.geonames.org/) (CC BY 4.0), the 10' climate of New and others, 2002 ([CRU CL 2.0](https://crudata.uea.ac.uk/cru/data/hrg/)), and [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/).

The method comes from published work; the code was written from scratch.

- J. Braun, S. Willett, *A very efficient O(n), implicit and parallel method to solve the stream power equation*, Geomorphology, 2013.
- G. Cordonnier and others, [*Large Scale Terrain Generation from Tectonic Uplift and Fluvial Erosion*](https://hal.archives-ouvertes.fr/hal-01262376), Computer Graphics Forum, 2016.
- R. Barnes and others, *Priority-Flood*, Computers & Geosciences, 2014.

Similar projects worth a look: [StreamPowerErosion](https://github.com/H-Schott/StreamPowerErosion), [erosion](https://github.com/ctkrug/erosion). No code was taken from them.

## Licence

The code is MIT. Maps copied from a real place contain data © OpenStreetMap contributors and Overture Maps Foundation, ODbL: see [A real place](#a-real-place). The real elevation data in `comparison.html` has its own owners and terms: see [DATA-SOURCES.md](DATA-SOURCES.md).
