# 🌍 How it works, without the maths

Most map generators stack layers of digital static, called *noise*, to make lumpy hills. This one uses noise only to decide **where the earth pushes up** and **how hard the rock is**. Everything else, the valleys, ridges, rivers, roads and towns, is grown by simulating nature and people.

> 🏔️ [Sculpting the land](#1-sculpting-the-land) → 🏜️ [Different landscapes](#2-different-landscapes-same-physics) → 🛣️ [Roads and towns](#3-building-roads-and-towns) → 📦 [Taking the data](#4-taking-the-data) → 🔍 [Keeping it honest](#7-keeping-it-honest)
>
> Want the formulas? They are in [MATH.md](MATH.md).

![One picture for each type of land, with what shapes it](examples/types.gif)

---

## 1. Sculpting the land

![A mountain range rising while rivers cut it](examples/gen_1_land.gif)

### ⚔️ Rivers against mountains

Two forces play tug-of-war:

| Force | What it does |
|---|---|
| ⬆️ **Uplift** | pushes the ground up and builds the ranges |
| 💧 **Erosion** | flowing water carves it back down |

The more water gathers in a spot, the more power it has to cut the rock. That is why mountain streams are steep and narrow, while rivers near the sea are wide and flat.

### 🧭 Finding the way to the sea

Before water can carve anything, it needs to know where to go:

1. The system starts at the sea and works upward, filling every trapped puddle, so each drop of rain has a clear path downhill.
2. Each spot looks at its 8 neighbours and sends its water down the steepest drop.
3. Following those paths tells how much land drains into each spot, and so the size of every stream and river.

### ⚡ Working fast, looking natural

- **Smart shortcuts.** Instead of tiny time steps that take forever, a clever method jumps ahead in big leaps and stays stable.
- **Big picture first.** The main valleys are carved on a rough map. Then the map gets finer and the water runs again, to carve the small gullies.
- **Hiding the grid.** Computer maps are made of squares, which can make ridges look too straight. Every point is nudged a little at random, so rivers and ridges bend naturally.
- **Landslides and creep.** A slope that is too steep slides until it rests at a natural angle. A gentle smoothing then rounds the sharpest edges, as slow-moving soil does over centuries.

---

## 2. Different landscapes, same physics

![A canyon forming](examples/how_canyon.gif)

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
| 💧 **Lakes and waterfalls** | old glaciers leave hollows that fill with water; where a side valley hangs above the main one, the stream falls; farmers dig ponds, and only a large town gets a dam |

![Glaciers and frost carving the high mountains](examples/gen_2_refine.gif)

### 💧 Lakes, falls and one last erosion

1. **Lakes.** In the mountains a glacier dug a hollow and left a rim of stones. The computer looks along the streams for such places, fills them up to the rim, and drops every one that would spill over the side.
2. **Ponds.** Farmers dig them into a gentle slope, a little lower than the meadow around. No dyke, no square corners.
3. **Waterfalls.** They stand where a side valley hangs above the main one, or where hard rock lies on soft. The falling water digs a pool below: the higher the fall, the larger the pool.
4. **One more erosion.** Lakes and falls changed the ground, so the streams dig their beds once more, from the top down to the sea. Where they cut too steep, the banks slide. Earth opens wide and soft, hard rock keeps its gorge.

Streams start thin. When two meet, their water adds up, so the river below is wider, but not twice as wide: it is also deeper and faster.

### 🔬 Big maps: look twice where it is steep

Think of a painter with a wall to fill. The sky gets a wide brush, the faces a thin one. A map of 100 km is made in the same way.

1. **Wide brush.** The whole land is made with one point every 111 metres: ranges, big valleys, rivers, towns.
2. **Where is it steep?** A plain has nothing to hide between two points. A mountain side does: gullies, small ridges, side valleys.
3. **Thin brush.** On the steep parts three more points are placed between each two, one every 28 metres, and the rain runs again. Water finds its ways down and cuts the gullies by itself.
4. **Put back the height.** Rain only takes away. So each piece of land is lifted again to the height it had: the mountain keeps its size, only its skin changes.
5. **Hands off.** Near roads, houses and water the ground stays as it was, or a street would end up in the air.

| One point every 111 m | The same place with dynamic density |
|---|---|
| ![Shaded relief of a mountain valley, blurred, with few shapes](examples/density_before.jpg) | ![The same valley with gullies, ridges and side valleys](examples/density_after.jpg) |
| ![The same kind of valley in 3D: one smooth slope](examples/density_view_before.jpg) | ![In 3D, with crests and side valleys on the slope](examples/density_view_after.jpg) |

White points are the wide brush, orange ones the thin brush:

![A flat valley floor with few points and the slopes around it with many](examples/density_points.jpg)

A map of 1000 km does it twice: first a point every 250 metres on the slopes, then, only around where you are looking, one every 31.

**And the rivers?** With few points a stream may end up half way up the side of its valley. So each one slides down until it lies at the bottom. If a small stream finds no place where it can lie, it is left out: better one stream less than one hanging in the air.

---

## 3. Building roads and towns

Turn on **Roads and towns** and the map does not scatter houses at random. It follows basic geography and economics.

### 🌵 First, what grows there

Temperature and rain decide the plants: a canyon gets bare red soil, scrub and junipers instead of meadows, with green only along its rivers; the Amazon gets rainforest with small clearings; a dry Greek island turns straw yellow. Going up a mountain it gets colder, so the plants change: mixed woods, then firs and pines, then low shrubs, meadow, stones, bare rock and snow. The wind brings the rain: the side that faces it is wetter, the side behind is drier. Good soil then decides how many fields there are, and fields decide how many people. No soil, no fields, few villages.

### 📍 Where people settle

Every spot gets a score for how good it is to live there. Flat, low ground near a river or the coast scores highest, with a bonus for hilltops. The best spot becomes the largest town, the next best the second, and so on: a few big centres and many small villages.

### 🛣️ Deciding what to build

Traffic between two towns depends on how big they are and how far apart. The system then plans like an engineer with a budget:

| 💰 What it costs | ⏱️ What it saves |
|---|---|
| flat ground is cheap, bridges and tunnels are dear | fuel, wear and the time of every driver, over 30 years |

So a quiet lane winds around a hill to stay cheap, while a busy motorway goes straight through it in a tunnel. Then the height of the road is worked out along the way, so it neither bumps over every dip nor floats across the valley. Wherever a road meets a river, there is a bridge.

### 🔀 Junctions and streets

- Ordinary roads bend to meet at right angles, with rounded corners.
- Streets are like the branches of a tree: the deeper you go, the narrower they get. Nothing wide hangs from something narrow.
- Where three ways meet and the main one turns sharply, a small roundabout says who goes first.
- A house never stands in the middle of a way.
- Motorways never get a simple crossroads. Where there is flat room they get a real interchange, with a bridge, roundabouts and ramps.
- Town streets grow outwards 10 metres at a time. They follow the slope, the main road and the streets already there, and stop at houses or cliffs.
- Where a street reaches a river it may cross it. The wider the river, the fewer the bridges.
- No road turns on a point: every sharp corner becomes a bend.

### 🚌 Catching the bus

Each bus line looks for the streets with most people who have no bus yet, goes through the centre and out on the other side. Then the next line looks at who is left. Villages get a line to the nearest bigger town, and one line picks up all those on its way. Stops are a short walk apart, just past a junction, where there are houses.

### 🏘️ Town zones and farms

![Roads first, then a town growing from its centre, then the fields](examples/gen_4_buildings.gif)

| Where | What you find |
|---|---|
| 🏛️ **Centre** | dense old streets, squares, schools and parks |
| 🏭 **Outskirts** | industry, on flat ground near main roads and junctions |
| 🚜 **Countryside** | a patchwork of fields where it is flat, woods where it is steep, with hamlets, lone farms and sheds along the lanes |

### 🏙️ When a town becomes a city

A village is a few houses along a road. As it grows, its shape changes:

- **An old town** keeps its narrow, tangled streets in the middle. Around them, where the walls once stood, runs a **ring road with trees**.
- **Outside the ring** the streets are straight and regular, planned block by block.
- **A big city** cannot fit everything in one centre, so new centres appear around the first.

![An old centre inside its ring of trees, regular streets outside](examples/new_city.jpg)

### 🌆 Great cities, and why they are there

On the big maps (100 and 1000 km) a metropolis can grow. You do not choose it: **the land decides**, and the map tells you why.

To teach it, we looked at the whole Earth. We cut it into 20,000 pieces as large as one map and asked each: what is your climate, do you touch the sea, how big is your largest city? The answers are clear. Mild coasts are crowded, deserts and cold forests are almost empty.

So the map asks three questions:

1. **How many people can live here?** As many as in real places with the same climate.
2. **Is there room?** Almost every real great city has more than 100 km² of flat ground around it. Without that, none starts.
3. **What kind of city fits?**

| The land | The city |
|---|---|
| Water near, little flat ground | grows **upwards**, like New York |
| Flat everywhere, dry or warm | **spreads** in low suburbs, like Melbourne |
| Inland, cool and green | grows in **rings**, like Paris |
| A Mediterranean shore with little room | **square blocks**, all the same height, like Barcelona |
| A wet plain by the sea, crowded | **many centres**, like Tokyo |

If there are not enough people for a metropolis, you get a **mixed city**: an old town with crooked streets and a church in the middle, straight new quarters around it, and works at the edge. With even fewer, a town as before.

![An old town with crooked streets, new regular quarters around it](examples/city_mixed.jpg)

The houses change too: glass towers and brick houses with fire escapes, pale stone with grey roofs, white verandas. And the ground is grey, as in a real city: pavement and asphalt, with green left for parks and some courtyards.

### 🧺 Who makes what

When the towns are there, the computer asks a simple question: can these people live on what they make?

1. **Count what they need** in a year: food, timber, stone, bricks, metal, electricity, goods, hospitals and offices.
2. **Look at what nature put where**: good soil, grass, woods, fish, clay, ore, falling water, wind.
3. **Share out the work.** Every place does what it is *better at than the others*. A village with grass keeps cows, one near clay makes bricks, the largest town has the hospital.
4. **Let prices move.** When something is short its price goes up, so more people make it, until there is enough of everything for everybody.
5. **Build it.** Quarries, mines, sawmills, silos, wind turbines and power stations appear near what they use, with a lane to the road.

No clay nearby? Then cement is burnt from any rock: it works, but takes more people. If the land is too poor for all, some leave.

![Land of each place coloured by its main work, with the trades between them](examples/new_economy.jpg)

---

## 4. Taking the data

Everything the simulation worked out can be taken away, all together or one thing at a time.

- **A map of one thing**, called a heatmap: height, rain, soil, people. Every spot has one number.
- **A graph**: points joined by lines. For rivers the points are springs and mouths, for roads they are towns and junctions, for buses they are stops.
- **The whole map**, as a 3D model or as one JavaScript file.

Ask for the rain, and the computer stops as soon as it knows the rain: no roads, no houses, a much shorter wait.

![Six maps of the same land: temperature, rain, slope, plants, people, rivers](examples/new_data.jpg)

---

## 5. Copying a real place

Instead of inventing, the simulator can also copy. You put a frame on a map of the world, and it asks four open archives what is there.

- **The ground** comes from heights measured from space.
- **What is on it** comes from OpenStreetMap, a map of the world drawn by volunteers: each road, each path, each park, each river.
- **The houses** come from Overture Maps, which adds to those drawn by hand the ones a computer recognised in photographs from above.
- **The weather** of the last years says which plants would grow there.

Then the pieces are fitted together. The river bed is made to go down all the way, the road is laid on the ground, a bridge is lifted over what it crosses, and a house gets walls and a roof. A satellite sees a vertical rock wall as a steep slope, so where the map says *here is a cliff* the wall is put back. It follows the drawn edge as one smooth surface, not square by square, or its rim would be a row of spikes. A path that seemed to climb the wall goes back to the top or to the bottom.

Roads need the same care. On a steep side, an error of a few metres in the measures would make a road jump up and down, or lean like a roof. So the simulator works like road builders do: it cuts into the hill above, fills below, and lays a road that is flat from side to side. Near a lake the road gets a low bank. A mountain path that would run straight up a rock face is left out. A country track gets no bridge: at the river it simply stops, and goes on from the other side. Nobody builds on a wall of rock, so a house that would hang there is left out. Cars drive on their own side, and stand still only in car parks. A house on a slope steps down with it, with more floors on the lower side.

The drawings of streets and of houses come from different hands, so sometimes a house lands in the middle of the road. Then the simulator does what a careful mapmaker would: it asks if the road is really that wide, and if it is, it slides the house aside by a few metres.

A big town has more than a hundred thousand houses, too many to draw in full. Far away each one is a plain box; windows, roofs, steps and lamps appear as you come closer.

 When nobody wrote how tall a house is, its size and its kind give a good guess.

---

## 6. Hiding a hundred strange things

There are a hundred odd objects: a bath with a periscope, a door without a house, a mammoth on roller skates. Every map hides some of them, and never less than one. Nobody chose the places by hand, and nobody has to remember them.

- **In a real place** the Earth itself is the dice. It is cut into squares of 400 metres, and the numbers of each square say what is hidden there and where. Copy the valley next door, and the squares you share hide the same things.
- **An invented map** gets a place on the Earth too. Its seed and its type choose the point, and from there on the squares do the same work. Here each thing tries many spots of its square and keeps the best hidden one: by a lake, in a wood, in a park or high up. Same seed, same point, same things.

Not all are as easy to meet. Half of them are common; three are legendary, and in a real place one square in a thousand has one. On invented maps they are rarer still, because anybody can make a hundred maps in an afternoon.

Nothing is put in a river, a lake, the sea or behind a dam, nor on a road or in a house. Parks are fine. In a wood one tree in five is missing around it, so it can be seen between the trunks.

![A thing hidden in a wood, seen between the trees](examples/strange_wood.jpg)

Go near one and a card tells its name and its story. The throne on the mountain is *Tronozzo Nessunesco*: "King Nobody rules from here. Nobody complains." The stories are fixed, one for each thing, in Italian and in English.

---

### 📱 Fitting into a phone

Drawing a map is like painting a wall in a fixed time: a slower painter must use fewer strokes. First the page reads the name of the graphics card and guesses how fast the painter is. Then it keeps an eye on the clock. If pictures arrive late, it paints them a little softer, plants fewer trees and leaves out the smallest details of distant houses. If they arrive early for a while, it puts things back, one step at a time. A step that proved too much twice is not tried again.

Phones have a second limit, memory: ask for too much and the browser shuts the page. So a phone starts with smaller tree pictures and reads the history of the land only when you ask for it. If the page is shut anyway, the next opening asks for less.

### 🎨 The same land in another world

A style never touches the map. It works on three layers, like a film set:

1. **Paint.** Every surface knows what it is: rock, field, roof, wall, water. The style repaints each one in its own way.
2. **Scenery.** Other trees grow where trees grew, the houses get new roofs, towers or patches, and big things are placed on free ground, always the same ones for the same seed.
3. **The last touch.** When the picture is finished, the comic style looks for the places where one thing ends and another begins and draws a line of ink there, then flattens the light into a few steps. The fantasy style adds a glow and mist in the valleys. The neon style looks, from every wet spot on the ground, at what a mirror there would show, and paints it faintly on the road.

## 7. Keeping it honest

The maps are not just judged by eye. Generated worlds and real places, including Italian towns and mountain motorways, are measured side by side: slopes, river curves, dead ends, share of bridges, density of buildings.

**A few known quirks**

- Generated rivers are a little too steep near the top and too flat near the bottom.
- Canyon walls look a little more ragged than real ones.
- On the maps of 100 km the smallest bumps of the mountains are a little rougher than real ones, and a few streams still sit slightly too high.
- High mountains have more small tops than real ones.
- Two different browsers may place a few houses differently on the same map: they round some sums in their own way.
- The economy counts work, not money.
- The flowing water in the viewer is simplified, so that it moves smoothly in real time. It never changes the map.

---

➡️ **Next:** [try it](https://kingpaic.github.io/realistic-terrain-js/) · [use the viewer](VIEWER.md) · [read the maths](MATH.md)
