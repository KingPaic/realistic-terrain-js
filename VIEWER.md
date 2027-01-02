# How to use the viewer

Open `index.html`, or the [online version](https://kingpaic.github.io/realistic-terrain-js/). Nothing to install. The first map is already made and opens at once. The first time, the 3D view takes up to half a minute to get ready.

![The viewer](examples/viewer.jpg)

1. In **Create** pick a type of land from the pictures, a size, and how many roads and towns. Press **Generate a new map**.
2. To make one certain map again, write its **seed** and press **Open**. The same number always gives the same map.
3. Look at it in **3D**, or press **Map** to see it from above.
4. Press **Play** at the bottom to see how it took shape.
5. In **Export** take what you need.

The most realistic maps are those up to 15 km. At 100 km there is a point every 111 m on the plains and every 28 m on the slopes; at 1000 km every km and every 250 m, and every 31 m near the camera: that last ground appears a moment after you arrive. **Info** shows how many points the map has. A 100 or 1000 km map with towns takes about one to three minutes; you can keep using the page meanwhile.

| To | Do this |
|---|---|
| Turn and tilt | drag, or `Q` `E` and `R` `F` |
| Move | right-drag, Shift+drag, or `W` `A` `S` `D` after clicking the map |
| Zoom | mouse wheel |
| Drive | **Drive**, choose from and to, **Start**. `W` faster, `S` slower. **Driver's view** changes seat |
| Walk | drag the orange figure onto the map. `W` `A` `S` `D` walk, Shift run, Space jump, mouse to look |
| Leave the car or the walk | Esc, or **Leave** |
| Read who lives where | **View**, **People and jobs under the names**. Off, the map shows only the names |
| Look for the strange things | go close to anything odd near lakes, in woods, on mountains. **Info**, **Strange things** lists what you found: a click takes you back there |
| See the relief better | **View**, **Height**. A real place opens at 1 ×, its true heights; an invented one at 1.5 × |
| Make room for the map | ☰ hides the panel |
| Share what you see | **Copy link**. The address always holds the map, the seed and your exact view, in the car and on foot too |

The strange things you found are kept only in your browser. Near one a card shows its name, how rare it is and its story: the button switches between Italian and English. There are a hundred kinds. White light means common, green uncommon, blue rare, purple epic, gold legendary. On maps of 1000 km they are as large as the symbols of the towns.

On maps of 100 and 1000 km the **Info** tab also says why each large city stands where it does.

Driving and walking work on maps up to 100 km; on 1000 km maps roads and towns are symbols. The page follows the light or dark theme of your computer.

## A real place

1. In **Create** choose **Real place**.
2. Write a town, a mountain or two numbers (latitude, longitude) and press **Search**, or drag the little map until the place is inside the red frame.
3. Choose 5, 10 or 15 km and press **Copy this place**. It takes from 5 seconds to a couple of minutes, depending on how many houses there are and on how busy the servers are.

You get the true heights, houses, roads, rivers and woods. Everything else works as on the other maps, and **Copy link** opens the same place again. If a server does not answer, wait a minute and press again. Every house is there, also in very big cities: far away they are plain boxes, and details come as you get closer.

Keep the credit *© OpenStreetMap contributors, Overture Maps Foundation* on pictures and files you share: exports already carry it.

## How the land was made

The bar at the bottom tells the history in chapters: uplift, valleys, gullies, slopes, ice, waves, roads, towns. Click a chapter to jump there, drag the bar, or press **Play**; the menu on the right changes the speed. A sentence says what is happening.

![The history of a map, in the middle of the uplift](examples/viewer_steps.jpg)

Every erosion step is a real one of the generator, with the rivers that flowed in that moment. The frames between one later stage and the next (canyon walls, ice, sea, beaches) are blended. Rock, woods and clouds appear only at the end, when the ground is finished.

## World styles

**View → World style** draws the same land as another world. The seed, the hills, the rivers, the roads and the houses stay where they are; how everything looks changes.

- **Realistic**: the normal look.
- **Comic frontier**: a dusty land drawn in ink. Flat steps of light, hatching in the shade, striped rock, houses mended with sheets of metal, cactus and flat-topped trees. Out in the country there are wind wheels, water towers, stone mushrooms and arches, bones, wrecks and one fort of scrap.
- **Fantasy**: steep coloured roofs over timber walls with every window lit, pink, violet and golden trees, giant toadstools, crystals, stone rings, wizard towers, islands that float, a planet with a ring in the sky and one castle. Nobody has an engine: a covered cart and a horse take the place of cars.
- **Neon night**: the land after dark. Dark towers with lit windows and signs in letters nobody can read, lines of light along the roads, wet ground that mirrors them, cars with light trails, glowing trees and greenhouses, platforms in the sky and one spire taller than everything.

It works on invented maps and on real places, in the car and on foot. The big things of a style always stand in the same places on the same map; on the 100 km and 1000 km maps there are only the colours. The link always holds the choice: `style=realistic`, `style=comic`, `style=fantasy` or `style=neon`. Maps from above and exported files do not change.

![A wind wheel and cactus in the comic style](examples/style_comic_land.jpg)
![The castle in the fantasy style](examples/style_fantasy_castle.jpg)
![The spire in the neon style](examples/style_neon_spire.jpg)

## Maps from above

**View → Maps** has a topographic map with height lines, the rivers, the road graph, the economy, and one heatmap for each kind of data. Point at a place to read its value. The wheel zooms, dragging moves, and the boxes beside the map show or hide rivers, roads, names and relief. On the climate maps the arrow is the wind that brings the rain. How it is worked out: [MATH.md](MATH.md#climate-temperature-rain-damp-air-snow).

![Topographic map](examples/new_map.jpg)

## Export

- **The whole map**: one JavaScript file that works alone, a 3D model (GLB), a terrain for game engines (RAW), a 16-bit heightmap, a water map.
- **Pictures**: the map from above that you are looking at, or the 3D view as it is on screen.
- **One thing at a time**: any heatmap or graph, in the format you choose. **Copy code recipe** gives the lines that make the same thing from your own code.

## On a phone or tablet

The land fills the screen: ☰ opens the panel, **Growth** the history. One finger turns, two fingers move, a pinch zooms. On foot, one finger looks around, and you walk while you hold a second finger down.

## Weak computers and phones

The page looks at the graphics card and picks one of four levels: lowest, low, medium, high. Phones and tablets start low, because their browser closes a page that takes too much memory. Then it watches the speed: if the frames get slow, the picture becomes softer and trees, grass and details of houses fewer; when it runs well again, they come back. A fast phone also gets a sharper picture than it started with.

You can choose by hand in **View → Detail**. Sharpness and the number of trees change at once, smooth edges and the pictures of the trees when you open the page again. `?detail=0` to `?detail=3` in the address does the same for one visit.

If the browser closes the page, or takes the graphics card away, the page opens again at the same view with a lighter level. If even the lightest is too much, you get the map from above, and a click on **3D** tries again. **View → Detail** then says what happened: that line helps if you report the problem. The land is the same at every level: only the drawing changes. One exception: on maps of 100 and 1000 km phones, and the lowest level, add fewer points on the slopes (one every 56 m and every 500 m), so small gullies are softer there.

## What you are looking at

High clouds drift in the sky. Around high mountains a layer of low clouds hangs below the tops; how many there are depends on the seed. In the car and on foot distant land fades into haze. Sky, clouds and haze are only for the eye and do not come from the simulation. Untick **Clouds** in **View** to remove them.

**Rain** runs a shallow water simulation on the graphics card and shows where the water gathers, brown where it cuts hardest. It never changes the map.

The sea, lakes and rivers have a moving surface: ripples, the sky and the mountains mirrored in them, colour that darkens away from the shore, and foam. Rivers run downstream, with white water where the bed is steep. The map has no sea floor, so that depth is guessed from the distance to land. Untick **Moving water** to save power; it also stops by itself on a slow graphics card.
