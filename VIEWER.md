# How to use the viewer

Open `index.html`, or the [online version](https://kingpaic.github.io/realistic-terrain-js/). Nothing to install. The first map is already made and opens at once. The first time, the 3D view takes up to half a minute to get ready: meanwhile you see the map from above.

1. Choose a **type** and a **size**, and a **seed**: the same number always gives the same map. Above 15 km the simulation is not that accurate: one height every 111 m at 100 km, every km at 1000 km.
2. Under **Roads and towns** choose none, few, normal or many. **Economy: who makes what** shares out the work between the places; untick it to skip that step. Then generate.
3. Drag the bar at the bottom, or press **Play**, to see how the map took shape. **Rain** shows where water gathers.
4. Change the view to see the relief, the heightmap, the rivers, the road graph or **Who makes what**. There every place is coloured by its main work and lines show the trades. Point at a place to read what it makes and why.
5. Use the buttons to download the heightmap, water map, picture, 3D model or road graph.

| To | Do this |
|---|---|
| Turn and tilt | drag, or `Q` `E` and `R` `F` |
| Move | right-drag, Shift+drag, or `W` `A` `S` `D` after clicking the map |
| Zoom | mouse wheel |
| Drive | **Drive**, choose from and to, **Start**. `W` faster, `S` slower. **Driver's view** changes seat |
| Walk | drag the orange figure onto the map. `W` `A` `S` `D` walk, Shift run, Space jump, mouse to look |
| Leave the car or the walk | Esc, or **Leave** |
| Share what you see | **Copy link**. The address always holds the map, the seed and your exact view, in the car and on foot too |

Driving and walking work on maps up to 100 km; on 1000 km maps roads and towns are symbols.

## On a phone or tablet

The land fills the screen and the controls stay hidden: ☰ opens them. One finger turns, two fingers move, a pinch zooms. On foot, one finger looks around, and you walk while you hold a second finger down.

## What you are looking at

High clouds drift in the sky. Around high mountains a layer of low clouds hangs below the tops; how many there are depends on the seed. Untick **Clouds** to remove both. In the car and on foot distant land fades into haze over several kilometres, less when you are high up. Sky, clouds and haze are only for the eye and do not come from the simulation.

Press Play and rain falls on the land while it takes shape: a shallow water simulation on the graphics card shows where the water gathers, brown where it cuts hardest. It is there to look at and never changes the map. The Rain button does the same on any single step.

The sea, lakes and rivers have a moving surface: ripples, the sky and the surrounding mountains mirrored in them, colour that darkens away from the shore, and foam on the shore of the small maps. Rivers run downstream, with white water where the bed is steep. The map has no sea floor, so that depth is guessed from the distance to land. Untick Moving water to save power; it also stops by itself on a slow graphics card.

The bar shows real stages of the generator: every erosion step is an actual one, while the frames between one later stage and the next (canyon walls, ice, sea, beaches) are blended.

## Maps of the climate

**Show → Climate** draws the temperature, rain, humidity, snow and plants of the map from above. Point at a place to read its numbers. The arrow is the wind that brings the rain. How it is worked out: [MATH.md](MATH.md#climate-temperature-rain-damp-air-snow).
