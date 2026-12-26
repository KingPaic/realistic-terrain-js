# How to use the viewer

Open `index.html`, or the [online version](https://kingpaic.github.io/realistic-terrain-js/). Nothing to install. The first map is already made and opens at once. The first time, the 3D view takes up to half a minute to get ready.

![The viewer](examples/viewer.jpg)

1. In **Create** pick a type of land from the pictures, a size, and how many roads and towns. Press **Generate a new map**.
2. To make one certain map again, write its **seed** and press **Open**. The same number always gives the same map.
3. Look at it in **3D**, or press **Map** to see it from above.
4. Press **Play** at the bottom to see how it took shape.
5. In **Export** take what you need.

Above 15 km the simulation is not that accurate: one height every 111 m at 100 km, every km at 1000 km. A 100 or 1000 km map with towns takes one to two minutes; you can keep using the page meanwhile.

| To | Do this |
|---|---|
| Turn and tilt | drag, or `Q` `E` and `R` `F` |
| Move | right-drag, Shift+drag, or `W` `A` `S` `D` after clicking the map |
| Zoom | mouse wheel |
| Drive | **Drive**, choose from and to, **Start**. `W` faster, `S` slower. **Driver's view** changes seat |
| Walk | drag the orange figure onto the map. `W` `A` `S` `D` walk, Shift run, Space jump, mouse to look |
| Leave the car or the walk | Esc, or **Leave** |
| Make room for the map | ☰ hides the panel |
| Share what you see | **Copy link**. The address always holds the map, the seed and your exact view, in the car and on foot too |

Driving and walking work on maps up to 100 km; on 1000 km maps roads and towns are symbols. The page follows the light or dark theme of your computer.

## How the land was made

The bar at the bottom tells the history in chapters: uplift, valleys, gullies, slopes, ice, waves, roads, towns. Click a chapter to jump there, drag the bar, or press **Play**; the menu on the right changes the speed. A sentence says what is happening.

![The history of a map, in the middle of the uplift](examples/viewer_steps.jpg)

Every erosion step is a real one of the generator, with the rivers that flowed in that moment. The frames between one later stage and the next (canyon walls, ice, sea, beaches) are blended. Rock, woods and clouds appear only at the end, when the ground is finished.

## Maps from above

**View → Maps** has a topographic map with height lines, the rivers, the road graph, the economy, and one heatmap for each kind of data. Point at a place to read its value. The wheel zooms, dragging moves, and the boxes beside the map show or hide rivers, roads, names and relief. On the climate maps the arrow is the wind that brings the rain. How it is worked out: [MATH.md](MATH.md#climate-temperature-rain-damp-air-snow).

![Topographic map](examples/new_map.jpg)

## Export

- **The whole map**: one JavaScript file that works alone, a 3D model (GLB), a terrain for game engines (RAW), a 16-bit heightmap, a water map.
- **Pictures**: the map from above that you are looking at, or the 3D view as it is on screen.
- **One thing at a time**: any heatmap or graph, in the format you choose. **Copy code recipe** gives the lines that make the same thing from your own code.

## On a phone or tablet

The land fills the screen: ☰ opens the panel, **Growth** the history. One finger turns, two fingers move, a pinch zooms. On foot, one finger looks around, and you walk while you hold a second finger down.

## What you are looking at

High clouds drift in the sky. Around high mountains a layer of low clouds hangs below the tops; how many there are depends on the seed. In the car and on foot distant land fades into haze. Sky, clouds and haze are only for the eye and do not come from the simulation. Untick **Clouds** in **View** to remove them.

**Rain** runs a shallow water simulation on the graphics card and shows where the water gathers, brown where it cuts hardest. It never changes the map.

The sea, lakes and rivers have a moving surface: ripples, the sky and the mountains mirrored in them, colour that darkens away from the shore, and foam. Rivers run downstream, with white water where the bed is steep. The map has no sea floor, so that depth is guessed from the distance to land. Untick **Moving water** to save power; it also stops by itself on a slow graphics card.
