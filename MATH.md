# The maths

The terrain is not noise. Noise only decides where land rises and how hard the rock is; the valleys, ridges and river network come from solving an erosion equation.

## 1. Rivers against uplift

![Uplift and rivers shaping a range, step by step](examples/gen_1_land.gif)

Height $z$ changes because land rises and rivers cut it:

```math
\frac{\partial z}{\partial t} = U(x,y) - K(x,y) (A + A_0)^{m} S^{n}, \qquad n = 1
```

Real rivers have an $m/n$ between about 0.27 and 0.45. On maps up to 15 km `mountains`, `hills`, `coast`, `continent`, `pangea`, `islands` and `word` use $m = 0.27$; fjords, canyon, atoll, amazon and the larger maps use $m = 0.45$. $K$ is scaled so that both cut equally hard where 0.4 km² drain.

| Symbol | Meaning |
|---|---|
| $U$ | uplift: strong along the mountain ranges, weak elsewhere |
| $K$ | how easily the rock erodes, $0.02 \cdot e^{c \cdot \text{noise}}$ with $c$ from 0.55 to 1.1: hard and soft areas |
| $A$ | upstream area, the land draining through the point (m²) |
| $A_0$ | hillslope area, 0.011 to 0.042 km² depending on the type: below it there is no real stream |
| $S$ | slope towards the next point downstream |

This is the *stream power law*. Where $U$ balances erosion, the slope of a river is

```math
S = \left(\frac{U}{K}\right) (A + A_0)^{-m}
```

so rivers are steep near the source, where little water has gathered, and flat near the mouth. Time has no real unit here: at the end the heights are scaled to the height wanted.

## 2. Where the water goes

Every step needs $A$ and a downstream neighbour $r(i)$ for each point $i$.

1. **Priority-Flood** (Barnes 2014) visits the points from the sea upwards with a priority queue and fills the hollows, so every point has a way out.
2. $r(i)$ is the steepest of the 8 neighbours on the filled surface.
3. Walking the same order backwards adds up the area: $A_{r(i)} \leftarrow A_{r(i)} + A_i$.

The cost is $O(N \log N)$ for the queue and $O(N)$ for the rest.

## 3. Solving it without tiny time steps

The obvious formula blows up unless the time step is very small. The implicit one (Braun and Willett 2013) does not. With $L_i$ the distance from $i$ to $r(i)$:

```math
F_i = \frac{K_i (A_i + A_0)^{m} \Delta t}{L_i}, \qquad
z_i^{\text{new}} = \frac{z_i + \Delta t U_i + F_i z_{r(i)}^{\text{new}}}{1 + F_i}
```

The points are visited from the sea upwards, so $z_{r(i)}^{\text{new}}$ is already known: one pass over the map, no system of equations.

## 4. Coarse to fine

For `mountains`, `continent` and `pangea` the river network forms on cells 4 times larger, then the surface is enlarged with Catmull-Rom interpolation to 2 times and 1 time, and eroded again each time. Big valleys come from the coarse grid, small gullies from the fine one, for a fraction of the cost. `hills`, `coast`, `islands` and `fjords` erode on cells 2 times larger only, on an area 1.3 times wider than the map, which is then cropped: the land goes on beyond the edges, as in a real map.

## 5. Hiding the grid

On a square grid, water can only leave in 8 directions, and ridges come out straight. Each point is therefore moved at random inside its cell, and $L_i$ is the distance between the moved points. The idea of an irregular river graph is from Cordonnier and others (2016).

## 6. Landslides

No point may stand higher above a neighbour than the critical slope allows:

```math
z_i \le \min_j \left( z_j + s_c d_{ij} \right)
```

with $s_c$ from 0.40 (22°) on isolated hills to 1.0 (45°) in fjords. Two sweeps over the map, one each way, apply it like a distance transform. A light smoothing then rounds ridges and valley floors, as creeping soil does.

## 7. What each type adds

![A plateau cut into a canyon, layer by layer](examples/how_canyon.gif)

**Valley floors.** Rivers open a narrow, curved floor that climbs towards the sides instead of a flat strip. The ground at distance $d$ from a river cannot stand higher than $z_r + 7 (2d/w)^2$ metres, for $d$ up to $1.1 w$. The width in metres grows with the area in km²: about $w = 62 \cdot A^{0.42}$, up to 200 m (narrower on islands). In the canyons the floor is a flat strip.

**Hills.** Strong creep (smoothing after every step) gives broad slopes. One map in five is a group of lone hills on a plain, like the Euganean Hills. River sediment buries the lowest ground under a gently sloping plain $p$ (thick around lone hills, thin elsewhere), through a soft maximum:

```math
z' = p + m \ln\!\left(1 + e^{(z-p)/m}\right)
```

**Coasts.** A landscape is eroded first and flooded afterwards: the sea level is the height that leaves the wanted share of land, so bays are drowned valleys. Sediment then fills the re-entrant corners: a sea cell with more land than sea around it becomes beach, for a few rounds.

**Islands.** Either the tops of a flooded landscape, or young volcanoes: cones with a crater, sometimes open to the sea, barely cut by streams.

**Fjords.** Ice widens the river valleys. With $q = A^{0.33}$ (km²), a valley cannot rise above a parabola, which gives the U shape:

```math
z(d) = z_c - 50 \cdot \min(q, 2.2) + (62 + 18 q) \frac{d^2}{w^2}, \qquad w \approx 205 q
```

Where neighbouring parabolas meet they leave sharp ridges. In half of the maps the ice also planed the tops: heights are pressed under a rolling plateau, and only the larger valleys are carved. Then the sea floods the result.

**Canyons.** An almost untouched plateau is cut by one large river. Each tributary climbs from the river with the slope its water allows, and stops cutting where it reaches the plateau:

```math
z_i = \min\left(z_{\text{plateau}},\; z_{r(i)} + k_s A_i^{-m} L_i\right)
```

The rock is a stack of layers, hard ones steep and soft ones gentle, with a flat step now and then. From each channel the wall climbs layer by layer, which makes cliffs and benches at the same height on both sides.

**Meanders.** The main river of `amazon` follows a sine-generated curve: its direction, not its position, swings with the distance $s$ travelled,

```math
\theta(s) = \theta_0 + \omega \sin\!\left(\frac{2\pi s}{\lambda}\right)
```

The wavelength is 11 times the river width, close to what real rivers do. The river of `canyon` swings with noise instead of a sine, so its bends differ in size.

**100 km and 1000 km.** The same erosion runs with more ranges and a much smaller $A_0$, then lengths and heights are stretched to the real size. It is a shape model at that scale, not a physical one, so above 15 km the result is clearly less accurate.

## 8. How it was checked

Generated and real maps go through the same measures: slopes, height distribution, radial Fourier spectrum, stream density and branching, river concavity, valley cross-section and coastline fractal dimension. `comparison.html` shows them side by side, with the ones that miss in red.

How fast a river flattens downstream (its concavity) is 0.38 to 0.46 on generated mountains and 0.27 to 0.32 in the real ones we measured; with $m=0.45$ everywhere it was 0.45 to 0.61.

Known misses: rivers are still a little too concave, canyon walls are more ragged than real ones, and islands have ridges that are too regular.

## References

- J. Braun, S. D. Willett, *A very efficient O(n), implicit and parallel method to solve the stream power equation governing fluvial incision and landscape evolution*, Geomorphology, 2013.
- R. Barnes, C. Lehman, D. Mulla, *Priority-Flood: An optimal depression-filling and watershed-labeling algorithm for digital elevation models*, Computers & Geosciences, 2014.
- G. Cordonnier and others, [*Large Scale Terrain Generation from Tectonic Uplift and Fluvial Erosion*](https://hal.archives-ouvertes.fr/hal-01262376), Computer Graphics Forum, 2016.
- W. B. Langbein, L. B. Leopold, *River Meanders: Theory of Minimum Variance*, USGS Professional Paper 422-H, 1966.
- R. B. Smith and I. Barstad, *A linear theory of orographic precipitation*, Journal of the Atmospheric Sciences 61, 2004
- J. Paulsen and C. Körner, *A climate-based model to predict potential treeline position around the globe*, Alpine Botany 124, 2014
- C. W. Thornthwaite, *An approach toward a rational classification of climate*, Geographical Review 38, 1948
- Weather stations: NOAA GHCN-Monthly v4, temperature and precipitation (public domain); Swiss stations: MeteoSwiss, homogeneous data series (CC BY 4.0)
- D. N. Karger and others, *Climatologies at high resolution for the earth's land surface areas*, Scientific Data 4, 2017; data: [CHELSA V2.1](https://www.chelsa-climate.org/datasets/chelsa_climatologies) (CC0)
- Land cover: NASA MODIS MCD12Q1 v6.1, 2022, via ORNL DAAC

- M. L. Messager and others, [*Global prevalence of non-perennial rivers and streams*](https://www.nature.com/articles/s41586-021-03565-5), Nature, 2021.
- I. Haviv and others, [*Evolution of vertical knickpoints (waterfalls) with resistant caprock*](https://researchportalplus.anu.edu.au/en/publications/evolution-of-vertical-knickpoints-waterfalls-with-resistant-capro/), Journal of Geophysical Research, 2010.
- L. B. Leopold, T. Maddock, *The Hydraulic Geometry of Stream Channels and Some Physiographic Implications*, USGS Professional Paper 252, 1953. Later exponents: E. Wohl, [*Limits of downstream hydraulic geometry*](https://www.uvm.edu/%7Epbierman/classes/gradsem/2005/papers/wohl2004.pdf), Geology, 2004, and the US EPA study of [*channel width in wadeable streams*](https://digitalcommons.unl.edu/usepapapers/100/).
- J. S. Scheingross, M. P. Lamb, [*Mass balance controls on sediment scour and bedrock erosion in waterfall plunge pools*](https://lamb.caltech.edu/documents/19813/Scheingross_Lamb_2021.pdf), Geology, 2021.
- A. D. Howard, *A detachment-limited model of drainage basin evolution*, Water Resources Research, 1994.
- A. S. Goudie, [*Waterfalls: forms, distribution, processes and rates of recession*](https://pressto.amu.edu.pl/index.php/qg/article/view/27731), Quaestiones Geographicae, 2020.
- Eawag, [*1200 new glacial lakes discovered*](https://www.eawag.ch/en/news-agenda/news-portal/news-detail/1200-new-glacial-lakes-discovered/).

## Big maps

At 100 km and 1000 km the same erosion law runs on a map with a direction: one side is mountains, the opposite side is the sea or a plain, and the other two sides are divides, so water can only leave from the low side. Plateaus are only cut where the upstream area passes a threshold, which leaves flat tops between the canyons.

Lowland rivers meander with the sine-generated curve of Langbein and Leopold (1966): the direction swings along the course as

$$\theta(s) = \omega \sin(2\pi s / L)$$

with some noise on both numbers. Each bed is then laid a few metres below the real plain and always descends, so the water cannot take a short cut.

## Roads and towns

Roads first, from the busiest to the smallest, then streets, houses and fields from the centre outwards:

![Roads being laid, then a town being built](examples/gen_4_buildings.gif)

Built after the erosion, only when asked for (`people: true`). `src/people.js` keeps the untouched ground in `t.natural`.


**Where people settle.** Every cell gets a score, high on gentle, low ground close to a river or the sea:

$$S = e^{-s/0.13} \left(1 + 1.1 e^{-r/700} + 1.6 e^{-c/500}\right) e^{-1.6 z/z_{max}}$$

with *s* the slope, *r* and *c* the metres to the river and to the coast, *z* the height. Hilltops get a bonus and a little chance is mixed in. The best cell becomes the first town, the ground around it is taken, then the next best, and so on. The *n*-th town has a population that follows the rank-size law, few big and many small:

$$P_n \approx P_1 / n^{1.15}$$

**What is worth building.** Traffic on a link follows the gravity law, the form measured on Korean motorways (Jung and others, 2008):

$$T_{ab} = k   P_a P_b / d_{ab}^2$$

Two towns are linked when no third town lies inside the circle that has them at its ends (a Gabriel graph), and the traffic of farther pairs is added to the links it uses. Each route then minimises euros per year:

$$\int \big( a c(s) + 365 T (h/v + w) \big) ds$$

where *c* is the cost of a metre of road, bridge or tunnel, *a* the yearly share of it over 30 years, *h* the value of an hour in a vehicle, *v* the speed and *w* the running cost. So a tunnel is dug only where enough people save enough time: a quiet lane goes round the hill, a motorway goes through it. An existing road is free to use again. Transit motorways, whose traffic comes from outside the map, appear by chance, more often with more traffic.

The traffic decides the class of the road, and the class decides the rest:

| | Vehicles a day | Steepest grade | Curve radius | On the ground | Bridge | Tunnel |
|---|---|---|---|---|---|---|
| Lane | under 250 | 15% | 15 m | 450 €/m | 5,000 €/m | 12,000 €/m |
| Local | 250 | 11% | 45 m | 1,100 €/m | 8,000 €/m | 15,000 €/m |
| Main | 2,500 | 7% | 118 m | 3,500 €/m | 15,000 €/m | 22,000 €/m |
| Motorway | 18,000 | 5% | 339 m | 12,000 €/m | 40,000 €/m | 55,000 €/m |

The radius is what the search aims for: a turn costs as the square of its angle. On hard ground some curves come out tighter.

Afterwards every road is walked once more. Where it turns more than 25° in 8 m, the corner is replaced by a bend as wide as the two sides allow, bridges included. Corners sharper than 40°, on one map of each type: coast from 72 to 0, mountains from 16 to 2, hills from 38 to 1.

The search moves on a 50 m grid with many directions and long jumps for bridges and tunnels (Galin and others, 2010). A long bridge or tunnel also needs enough traffic: the longest one allowed on an ordinary road grows with the square root of the vehicles, up to 12,000 a day. No ordinary road may cross a town in a cut deeper than 3 m without paying dearly for it, nor bridge more than 450 m of open sea: there people take a ferry or go around. Lines are then smoothed and slid sideways onto the slope at the height the grade allows. Cuts are 1 in 1.2, banks 1 in 2.

**Junctions.** An ordinary road bends to meet the other at a right angle, with rounded corners. A motorway is never joined on the level: where 290 m each way are on the ground and gentle, it gets a diamond interchange, two roundabouts on either side, a bridge between them and four ramps. Where no such place exists there is no interchange. Other roads pass 7.5 m above it (5.6 m close to a junction). Piers are left out where they would stand on a road below, and tunnel mouths are short galleries covered with earth.


**How many places.** `density` multiplies the number of towns (0.4 to 5) and packs them closer by its square root. Places still cut off afterwards get a steeper road to the nearest part of the network, if one is possible.

**Streets.** They branch from the roads and grow 10 m at a time. The direction is a weighted mean of four wishes: along the contour lines (more on steep ground), along the town plan, along the nearest road, and around the square in old centres. A street and the one across it count as the same direction, so the mean is taken on four times the angle:

$$\theta = \tfrac14   \mathrm{atan2}\Big(\sum_i w_i \sin 4\theta_i, \sum_i w_i \cos 4\theta_i\Big)$$

A street stops at water, at a house, where it gets too steep, or where it meets another street. New ones are opened from the centre outward until there is room for everybody.

**Town bridges.** Where a street comes to a river it may go over, on the shortest way across, straight and never over a lake, the sea or a waterfall. The wider the river, the farther apart the bridges (Plasencia-Lozano, 2018); in twelve Italian towns we counted one about every 750 m of river.

**Larger towns.** Growth changes how a town is built, not only how wide it is:

- *Over 4,000 people* an old town or a port gets a ring road with trees, 170 to 520 m from the centre: where walls came down, many European towns laid a boulevard. Inside it the streets stay narrow and tangled. Outside they turn towards one common direction, with a street about every 115 m, close to the 113 m blocks of Cerdà's plan for Barcelona.
- *Over 50,000 people* there is a business district, and secondary centres around the first:

$$n = \left(\frac{P}{50000}\right)^{0.64}, \text{ from 1 to 8}$$

  The number of centres grows more slowly than the people: congestion makes a new one pay only now and then (Louf and Barthelemy, 2013). Measured exponents go from about 0.6 to 0.8; 0.64 is our choice inside that range.

![An old centre inside its ring of trees, regular streets outside](examples/new_city.jpg)

**Houses.** Houses stand partly on the front, in short uneven groups, and about half behind them, up a drive. Nothing is built within a few metres of the rivers, measured on the same smooth line that is drawn.

**Zones.** The land around and inside the towns follows the logic of a town plan. Who can pay most for being central gets the centre (Alonso, 1964), so uses form rings; the size of the rings grows with the square root of the people (Lemoy and Caruso, 2021). Our unit is

$$r_0 = 7 \sqrt{P} \ \text{metres}$$

which gives about 1.1 km for 25,000 people. The Italian rules for town plans (DM 1444/1968) name the zones: old centre, completed areas, new housing, industry, farmland and services, with at least 18 m² per person for schools, parks, parking and public buildings.

- *Industry* takes flat ground 1 to 2.3 $r_0$ from the centre, near main roads and junctions, in compact estates.
- *Schools, parks and playing fields* are reserved while the streets are still growing, so they are inside the town and not in what is left over.
- *Farmland and woods* depend on slope. We measured how much of the ground is farmed or wooded at each slope in six Italian areas 30 km wide. Those areas disagree: on slopes near 15% most of the Marche hills are farmed, most of the Langhe hills are wooded. The table therefore has two ends, and each map gets its own place between them.
- *Plots* come from a register: districts of about 900 m (a Voronoi diagram), each cut into fields of about 240 by 125 m in its own direction. One plot has one crop. Farms stand along them, about one every 45 hectares.


Real and generated towns were measured in rings of $r_0$: ten real ones (Correggio, Suzzara, Guastalla, Casalmaggiore, Cesenatico, Mondovì, Lugo, Pontedera, Senigallia, Osimo), and the eleven generated towns over 3,000 people of six maps. Median, with the lowest and highest in brackets:

| Distance from the centre | Ground covered by buildings, real | Generated | Buildings per hectare, real | Generated |
|---|---|---|---|---|
| 0 to 0.5 $r_0$ | 23% (18 to 36) | 21% (5 to 27) | 9.0 | 12.8 |
| 0.5 to 1 | 15% (6 to 21) | 11% (3 to 15) | 5.4 | 5.2 |
| 1 to 1.5 | 6.6% (2.8 to 13) | 6.8% (2.5 to 13) | 2.0 | 3.5 |
| 1.5 to 2.2 | 4.4% (2.4 to 6.9) | 1.5% (0.6 to 5) | 1.2 | 0.6 |
| 2.2 to 3 | 2.7% (0.2 to 3.7) | 0.4% (0.1 to 1.1) | 0.6 | 0.2 |

This table was measured before the countryside below was added.

**The lived-in countryside.** Around each town small groups of houses, courtyards and sheds at the end of a drive are added until every ring has the buildings per hectare of the real towns above. Farther out there are two more kinds of place: about 12 hamlets every 100 km² of farmable land (Italy has 36,000 small settlements, ISTAT 2021), and scattered farms, square by square of 250 m, those nearest to a road first. In the real hills we measured (Casentino, Chianti, Langhe) one square in five to one in two has houses in it.

| Buildings per km² away from the towns | |
|---|---|
| Real hills | 12 to 59 |
| Generated `hills` | 47 |
| Generated `coast` | 24 |
| Generated `mountains` | 12 to 42 |

### Buses

`src/transit.js`. Lines and stops were measured on twelve towns in OpenStreetMap.

- *How many lines.* For $P$ people, $n = 0.62 (P/1000)^{0.66}$, at least one from 1,800 people up.
- *Where they go.* Each line starts from the street that leads to most people not yet served, and goes through the centre and out on the other side. The people along it then count for 12%, so the next line looks elsewhere. A smaller place gets a line to the nearest bigger one; the farthest come first, so that one line picks up those on its way.
- *Where they stop.* One stop every 280 m where there are houses, just past a junction, never on a bridge, in a tunnel or on a motorway.

On generated maps 91 to 94% of the homes in towns are within 300 m of a stop, and stops are 265 to 283 m apart.

The land uses below were drawn with an earlier version, before the ring roads and the regular quarters.

![Land use of four real towns and four generated ones](examples/zones_comparison.png)

Real land use in the picture: © OpenStreetMap contributors (ODbL) and ESA WorldCover 2021 (CC BY 4.0).

**Streets and roads, measured with that same earlier version against** four Italian hill and mountain areas and two motorway areas in OpenStreetMap (medians, 10 km maps, a few seeds):

| | Real | Generated |
|---|---|---|
| Houses more than 25 m from the road axis | 40 to 58% | 41 to 56% |
| Built-up road with houses on both sides | 24 to 37% | 40 to 50% |
| Distance to the nearest house | 17 to 24 m | 18 to 23 m |
| Streets per junction | 2.3 to 2.8 | 2.4 to 2.8 |
| Dead ends | 17 to 34% | 22 to 30% |
| Street between two junctions | 42 to 58 m | 30 to 43 m |
| Houses per hectare around a house | 2 to 6 | 5 to 11 |
| Local roads: grade | 4 to 7% | 5 to 10% |
| Local roads on bridges | 0.2 to 0.9% | 0.9 to 2.7% |
| Main roads on a crowded mountain map, on bridges | | 9%, longest 514 m (it was 21%, 1205 m) |
| Mountain motorway on bridges and in tunnels | 58% (one stretch, Bologna to Florence) | 35 to 91%, more bridges and fewer tunnels |

**Assumptions, not measurements:** *k*, the traffic at which a road changes class, the discount rate of 3%, 1.4 people per vehicle, 0.25 euros per km and most unit costs. The value of time, 14.72 euros per hour, is from the 2022 guidelines of the Italian transport ministry. At 100 km roads, tunnels and houses are laid finer than the 111 m grid, each building stands for 4 to 13 people, and more when a map would pass 36,000 buildings. At 1000 km towns and road widths are drawn 8 times larger than life, or they could not be seen: one building stands for a block of about 80 m. A smooth random field makes some ground up to about twice as costly there, so that long roads bend.


Sources: E. Galin and others, [*Procedural Generation of Roads*](https://perso.liris.cnrs.fr/egalin/Articles/2010-roads.pdf), 2010, and [*Authoring Hierarchical Road Networks*](https://perso.liris.cnrs.fr/eric.guerin/download/pg2011.pdf), 2011; A. Emilien and others, [*Procedural Generation of Villages on Arbitrary Terrains*](https://perso.liris.cnrs.fr/egalin/Articles/2012-villages.pdf), 2012; R. Louf, P. Jensen, M. Barthelemy, [*Emergence of hierarchy in cost-driven growth of spatial networks*](https://arxiv.org/pdf/1305.3282), 2013; W.-S. Jung and others, [*Gravity model in the Korean highway*](https://arxiv.org/pdf/0710.1274), 2008; M. Barthelemy, A. Flammini, [*Modeling urban street patterns*](https://arxiv.org/pdf/0708.4360), 2008; W. Alonso, *Location and Land Use*, 1964; R. Lemoy, G. Caruso, [*Radial analysis and scaling of urban land use*](https://doi.org/10.1038/s41598-021-01477-y), Scientific Reports, 2021; Y. Parish, P. Müller, *Procedural Modeling of Cities*, 2001; R. Louf, M. Barthelemy, [*Modeling the polycentric transition of cities*](https://arxiv.org/abs/1309.3961), 2013; [the Cerdà plan](https://www.wikipedia.org/wiki/The_Cerd%C3%A1_Plan); Italian town planning standards, [DM 1444/1968](https://www.gazzettaufficiale.it/eli/id/1968/04/16/1288Q004/sg); Italian road design rules, [DM 5/11/2001](https://moodle2.units.it/pluginfile.php/381626/mod_resource/content/1/DM_2001.pdf).

## Who makes what

![Land of each place coloured by its main work, with the trades between them](examples/new_economy.jpg)

Code: [src/economy.js](src/economy.js). A pass of its own after roads and towns. Left out, the map stays exactly as it was. The aim is an area that can supply itself: enough of ten goods for everybody who lives there.

**What people need.** 450 jobs for every 1,000 people, shared as in Italy (World Bank, 2023): 3.6% on the land, 26.6% in industry, 69.8% in services. 261 of them are work every place does for itself (shops, schools, building sites). The other 189 make goods that can be traded:

| Good | Jobs per 1,000 people | Good | Jobs per 1,000 people |
|---|---|---|---|
| Grain, fruit, vegetables | 8 | Metal | 12 |
| Milk, meat, fish | 6 | Electricity | 5 |
| Timber | 2 | Food industry | 12 |
| Stone and gravel | 6 | Manufactured goods | 50 |
| Bricks and cement | 4 | Offices, hospital, high schools | 84 |

The split inside the three groups is our choice.

**What nature gives.** Each place owns the land nearest to it, a little farther for a large one. There we count fields, grass, woods, sea and falling water, and look for deposits: ore in hard rock high up, stone on hard slopes, gravel 60 to 1,100 m from the rivers, clay farther out on the flat. Limits come from numbers such as 0.17 hectares of fields to feed a person (Kastner and others, 2012), 5 m³ of wood growing on a hectare each year, of which half is cut, and 0.5 m³ used by each person (from the FAO world total). A river gives

$$P = 9.81 Q h \cdot 0.8 \ \text{kW}$$

with $Q$ the flow in m³/s, 60% of the rain on the land above, and $h$ the fall in metres.

Every good also has a way that needs no gift of nature, only more work: greenhouses, indoor livestock, tree plantations, rubble used again, scrap metal, sun.

**Who does it.** Nobody needs to be the best at anything: a place does what it is *relatively* better at (Ricardo, 1817). If $a_{rk}$ is what one worker of place $r$ makes in way $k$ and $p$ the price of that good, the share of its workers who choose it is

$$s_{rk} = \frac{(p a_{rk})^{\theta}}{\sum_j (p_j a_{rj})^{\theta} + 0.3^{\theta}}, \qquad \theta = 13$$

This is the form of Eaton and Kortum (2002). The last term is work sold outside the map. Prices then move until there is 2% more than needed of everything:

$$p_g \leftarrow p_g \left(\frac{1.02 D_g}{S_g}\right)^{0.12}$$

Where nature gives little, more people work, up to 55 in 100. If that is still not enough, some leave. Offices and hospitals look for the largest town, the easiest to reach for all (Christaller, 1933); factories work better where many do it together. What is left over goes to the nearest place that lacks it.

**On the ground**, on maps up to 15 km, the main work of each place is built: quarries and pits are dug, mines, sawmills, silos, greenhouses, wind turbines, solar fields and power stations stand near what they use, with a lane to the nearest road. The heavy ones go to the material and not to the market, as in Weber (1909).

**Choices of ours, not measurements:** the value of $\theta$, the 0.3, how fast each way of working is, and how rich a deposit is. Money, wages and transport costs are not in the model, and distance only decides who buys from whom.

`node test.js economy` checks that there is enough of all ten goods, that every place is known for something it really makes, and that nothing is built in water, on a road or on a house.

Sources: J. Eaton, S. Kortum, *Technology, Geography, and Trade*, Econometrica, 2002; W. Christaller, *Die zentralen Orte in Süddeutschland*, 1933; A. Weber, [*Theory of the location of industries*](https://transportgeography.org/contents/chapter2/transport-and-location/weber-location-triangle/), 1909; T. Kastner and others, [*Global changes in diets and the consequences for land requirements for food*](https://www.rug.nl/news/2012/04/object1080401189?lang=en), PNAS, 2012; FAO, [*Global forest products facts and figures*](https://openknowledge.fao.org/items/cbe4a089-f789-476c-95a5-5c39d5a4cf74); USGS, [*Porphyry copper deposit model*](https://www.usgs.gov/publications/porphyry-copper-deposit-model); [jobs in Italy by sector](https://statista.com/statistics/1202973/distribution-of-employment-in-italy-by-sector).

## Climate: temperature, rain, damp air, snow

Code: [src/climate.js](src/climate.js). Every map is modelled on a real place, and takes from it the temperature at sea level, how fast it drops with height, the gap between summer and winter, the rain of each month (all fitted to weather stations) and the wind that brings the rain. The mountains of the map do the rest. In the viewer: **Show → Climate**.

**Temperature.** At height $h$ (km) in month $m$, with $\Gamma$ between 4.6 and 6.7 °C per km in most places:

$$T_m = T_0 - \Gamma h + A\cos\frac{2\pi (m - m_0)}{12}$$

Slopes facing the noon sun count as up to 1 °C warmer, those in the shade as much colder.

**Rain.** A simple version of the linear theory of Smith and Barstad (2004). Air is followed along the wind. Its vapour thins out with height as $e^{-h/L_v}$, $L_v = 2.5$ km. When it climbs by $dh$ it makes cloud, when it goes down it loses it. Cloud turns into falling drops, and drops reach the ground, each after a way of $D = 14$ km (15 m/s for 930 s):

$$\frac{dc}{dx} = F e^{-h/L_v}\frac{1}{L_v}\frac{dh}{dx} - \frac{c}{D} \qquad \frac{ds}{dx} = \frac{c}{D} - \frac{s}{D} \qquad P = P_0 F \left(1 + K \frac{s}{D}\right)$$

$F$ is how much vapour is left: rain takes half of what falls out of it, and it fills up again over 300 km. So the windward side is wet, the wettest belt is before the crest, and the lee side is dry. $K = 70$ km is the same everywhere. The result is the average of three winds, the main one and two at 35° to it. On trade-wind islands the air cannot rise above a lid at 2.0 to 2.2 km and rains sooner ($D = 2.5$ km), which leaves the high tops dry.

| Rain on an island like Maui, wind from the right | What grows there |
|---|---|
| ![The windward side is wet, the lee side and the high crater are dry](examples/climate_map_rain.jpg) | ![Rainforest on the wet side, dry grass on the other](examples/climate_map_plants.jpg) |

**Humidity.** The vapour pressure falls with height, $e = e_0 e^{-h/L_v}$, a little more where it rains more. Relative humidity is $e/e_s(T)$ with the formula of Magnus, $e_s = 6.112\exp\frac{17.62 T}{243.12 + T}$ hPa.

**Snow.** Month by month: precipitation is snow below −2 °C, rain above 4 °C, mixed in between. Melt is 4 mm of water per day and degree above zero, counting that the days of a month wander 4.5 °C around its mean. What still lies in June is drawn white. Where a year brings more than it melts, the snow is there for good; there wind and avalanches gather 1.6 times the snow that falls, and melt counts 3 mm.

**Water for the plants.** The demand of the air is Thornthwaite's (1948). A soil that stores 150 mm is filled by rain and melt and emptied by the plants. This gives $\alpha$, the share of the demand that is met, the number of dry months, and the ratio of rain to demand.

### What grows, going up

Trees need warmth to grow: the woods end where the days above 0.9 °C are fewer than 94 or their mean is below 6.4 °C (Paulsen and Körner, 2014). $\Delta$ is how many degrees a spot is below that.

| | belt | rule |
|---|---|---|
| 1 | broad-leaved woods | more than 1750 degree days above 5 °C |
| 2 | mixed woods | 1150 to 1750 |
| 3 | firs and pines, shorter and thinner near the limit | under 1150 |
| 4 | dwarf pines and low shrubs | $\Delta$ up to 1.2 °C |
| 5 | high meadow | up to 2.3 |
| 6 | stones with a few cushions of plants | up to 3.7 |
| 7 | bare rock | above |
| 8 | lasting snow | more snow than melt |

![Firs end, shrubs go on, then meadow, rock and snow](examples/new_belts.jpg)

Dry places have other belts: Mediterranean scrub where at least 2.5 months are dry and winters are mild, dry grass where $\alpha$ is under .30 to .52, and on the plateaus of the American West desert scrub below a rain-to-demand ratio of .42, junipers up to .80, pines above. Where the coldest month stays above 15.5 °C: dry woods with a long dry season, rainforest without one, cloud forest higher up. These limits between belts are ours, set by looking at satellite maps. Rivers keep a green strip in a desert, and flooded forest in the Amazon.

A map is 10 km wide and a few hundred metres high, a real range is bigger. So a height on the map is first turned into the height it stands for in the real place, and distances grow by the same factor. Where the rock walls of a map start lower than the woods of that place would end, the belts below the walls are squeezed to leave room for shrubs and meadow.

### Checked against real data

The same code was run on the **real** relief of the 17 places, and compared with measurements there.

![Land cover by height: satellite and model, in the Alps, Himalaya, Norway and Patagonia](examples/climate_belts.svg)

| | less than half wooded above: satellite | model | mostly ice above: satellite | model |
|---|---|---|---|---|
| Alps | 1,935 m | 2,373 m | 3,406 m | 3,340 m |
| Himalaya | 3,453 m | 3,991 m | 5,663 m | 5,174 m |
| Western Norway | 460 m | 688 m | 1,423 m | 1,569 m |
| Southern Patagonia | 273 m | 641 m | 847 m | 1,191 m |

The satellite sees fewer woods than the climate allows, mostly because people cleared the upper woods for pasture, and because trees need centuries to climb after a warming. It also has one colour for about 20 hectares. The model shows too little bare rock because climate alone does not make it: on the generated maps rock also comes from steep ground.

![Rain measured by 175 gauges against the rain of the model](examples/climate_rain.svg)

| | data | result |
|---|---|---|
| Temperature | 371 stations | mean error 0.9 °C (the lines were fitted to these stations) |
| Rain | 175 gauges in 12 places | correlation 0.85. Inside a single place .83 in the Appalachians, .99 in Galicia, .88 in Big Sur, .72 and .83 on the Colorado Plateau, .56 in Norway, .57 in Hawaii, .40 to .45 in the Alps and Tuscany |
| Vapour in the air | 29 Swiss stations, 273 to 3571 m, not used for the fit | mean error 0.3 hPa; relative humidity within 5 points on average |

**Maps side by side.** Each square is 96 km wide, on the real relief. On the left of each pair is CHELSA V2.1, a climate map of the years 1981 to 2010 with cells of about 1 km. It is worked out from weather data and relief, so it is a good reference but not a direct measurement.

![Rain and temperature of Maui, Grand Canyon, Western Norway and the Central Alps: climate map and this model](examples/climate_real_vs_model.jpg)

| | rain: correlation | mean, CHELSA | mean, model | typical error | temperature: correlation | mean error |
|---|---|---|---|---|---|---|
| Maui | 0.41 | 1,609 mm | 1,345 mm | 47% | 0.99 | 0.5 °C |
| Grand Canyon | 0.76 | 418 mm | 338 mm | 13% | 0.98 | 0.4 °C |
| Galicia | 0.59 | 1,864 mm | 1,612 mm | 15% | 0.97 | 0.3 °C |
| Western Norway | 0.55 | 2,570 mm | 1,416 mm | 44% | 0.98 | 0.4 °C |
| Big Sur | 0.75 | 564 mm | 474 mm | 19% | 0.83 | 1.2 °C |
| Central Alps | 0.55 | 1,593 mm | 1,118 mm | 30% | 0.99 | 1.1 °C |

Temperature is close almost everywhere. Rain has the right wet and dry sides, but the model is drier than CHELSA in all six places, most of all in Norway and the Alps. Our level of rain comes from the gauges, which mostly stand in valleys.

**Where it does not work.** In the Himalaya and around Manaus the model does not tell the wet gauges from the dry ones (correlation −.15 and −.38): monsoon rain in deep valleys and storms over flat forest do not follow this theory. Inside the Alps, rain comes from more than one side and one main wind is too simple: guessing the same rain everywhere does better there. One level of rain per place is fitted, so the test is about where it rains more or less, not about the total. The woods of southern Patagonia stand 1 °C colder than the general rule, so they have their own limit.

## Soil and people

**From soil to people.** Each kind of ground has a value from 0 to 1 for how much food a field gives: .85 for the soils of broadleaf woods, .62 Mediterranean, .26 dry grassland, .05 rainforest (its soil is washed out, so a field rests for years after two harvests; .35 on young lava), .01 desert. These values are our estimate. Multiplied by a factor for the slope and averaged over the map they give $s$; the share of land within 900 m of the sea adds fish, $f = .20 c$. Then

$$F = \frac{s + f}{.42} \qquad \text{places per km}^2 = .015 + .21 F$$

The size of the largest town grows with $F$ too, and the places go where the soil within 900 m is best. No soil, no fields, few people: a 10 km canyon has about 4 people per km², the Amazon 14, the coast of Cilento 120.

## Waves and beaches

Code: [src/beaches.js](src/beaches.js). It works on the finished land, where there is a sea; a river makes no beach.

1. **Waves.** From every point of the shore 16 rays look for open water, up to 9 km. Wave height grows with the square root of that distance (the fetch), more on the side the wind of the map comes from. Waves bend towards headlands, so those get up to 1.45 times the power and bays about half.
2. **Headland or bay.** The share of land in the squares of 130 m and 380 m around a point: more than half is a bay, less a headland.
3. **Cliffs.** Exposed headlands are cut back by up to 60 m where the land is low, and end in a wall of 5 to 29 m.
4. **Sand.** It comes from the headlands being cut and from the rivers, as the square root of the land they drain. It is moved along the shore, with the waves and from where there is too much to where there is less: the one-line model of Pelnard-Considère (1956), here on the cells of the shore. Bays with gentle ground on both sides hold it, headlands and steep shores do not.
5. **Shape.** Where enough sand stays, the beach is 8 to 110 m wide, rises to about 3 m, and goes on under water with the profile of Dean (1991): depth $= A d^{2/3}$, with $A = .1$ for sand of 0.2 mm.

The result is sand on 9 to 42% of the coast on 9 maps of 10 km (fjords almost none). Satellites find 31% of the world's ice-free shores sandy, 22% in Europe (Luijendijk and others, *The State of the World's Beaches*, 2018).

On the 100 km maps beaches only colour the shore, on the 1000 km ones they are left out: a cell is wider than a beach.

## Lakes and waterfalls

![A waterfall over a wall of rock](examples/new_waterfall.jpg)

Code: [src/waters.js](src/waters.js). All of it exists on maps up to 15 km. Where the ground does not ask for it, there is none: many maps have no waterfall and most have no dam.

**Natural lakes.** A lake needs a hollow with a rim. In the mountains a glacier digs the hollow and its moraine is the rim. At every point of a small stream (less than 40 km² of land draining into it) a rim of 2.5, 4 or 6 m is tried, and the ground behind it is filled up to that level by a search from cell to cell. The place is dropped if the water would spill over a side or go round the rim. The front is an uneven arc bent towards the ice at its sides, as moraines are, so no shore is a straight line. The rest are ranked by

$$\text{score} = \frac{\min(A, 9)}{(30+w)(4+e)}$$

with $A$ the area in hectares, $w$ the width of the rim and $e$ its height in metres, times 1.5 where ice has been, and a random factor. The best are kept, up to 0.17 per km² in the mountains and 0.05 on the hills. The depth grows away from the shore:

$$d(x) = D\left(1-e^{-0.17 x/D}\right), \qquad D = .045\sqrt{A_{m^2}}\ \text{, between 3 and 18 m}$$

**Lakes and road works.** Cuts for roads can lower the ground beside a lake. If the shore of a pond ends more than 1.5 m under its water, or a road passes there below the water, the pond is drained. On a bigger lake the shore is raised again to 0.4 m above the water, never above the untouched ground, where no road passes.

Lakes of this kind are mostly small in nature too: of the glacial lakes formed in Switzerland since 1850, more than 90% are under one hectare (Eawag, 2021). Ours are 0.5 to 21 hectares, because one cell of the map is already 0.06.

The stream leaves over a sill just under the level of the lake. Only once it is clear of the shore does it run down the front of the moraine, 16 m in 100, so the lake never drains into its own outlet. The ground around the water is never left lower than the water.

**Dams.** There is one at most, and only if all of this holds:

| Condition | Why |
|---|---|
| a town of at least 5,000 people on the map | somebody has to drink the water and pay for the wall |
| a wall no longer than 200 m, 16 to 46 m high | the valley has to be narrow |
| a lake of at least 7 hectares, on a river that drains at least 1.5 km² | it has to fill |
| $V \ge 45 \cdot 0.36 h^2 w$ | at least 45 m³ of water for each m³ of concrete |

These limits are our choice. In 21 maps tried, two got a dam (187 and 175 m long).

**Ponds.** People dig them for the dry months: beside the fields, and more often on high pastures, where the cattle drink. They are 1.6 to 3.2 m deep, on ground less steep than 6% (8.5% on pastures). The shore is an uneven oval, and the water lies 0.8 m under the lowest ground around it: the basin is cut into the slope, with banks of 13%, so there is no dyke to hold it up. Up to 0.16 per km² of field and 0.45 per km² of pasture.

**Waterfalls.** They are born where a side valley hangs above the main one, or where hard rock lies over soft, and then walk upstream, because the falling water digs at the foot of the step (Haviv and others, 2010; Goudie, 2020). So the steps are looked for along the streams: at least 11 m of drop with a slope over 42%, steeper than the bed above it. They are ranked by

$$s = \min(D, 45) A^{0.3} (1 + \tfrac12 k) (1.4 - S_{up})$$

times a factor that prefers short, steep steps, where $D$ is the drop, $A$ the land draining there, $k$ the hardness of the rock (−0.6 to 1) and $S_{up}$ the slope above the lip: a gentle valley above a step is the mark of a hanging valley. The bed is then cut down to the foot, with a niche around it. In the viewer the wall behind the water is a mesh of its own, with banks of rock, blocks and cracks.

**The pool below.** Falling water digs a pool at its foot, larger where the fall is higher and the stream bigger. Its radius in metres is

$$r = 1.2\sqrt{A} + 1.9\sqrt{D}$$

This law is our choice. It was set so that a fall of 3 m makes a pool of about 4 m, as at Switzer Falls in California (Scheingross and Lamb, 2021). Around it the ground climbs gently from a rim of gravel.

**Rivulets.** Most streams are tiny, and 51 to 60% of the length of the world's rivers stops flowing at least one day a year (Messager and others, 2021). The small ones wind more. A stream has water from end to end or is a dry bed of stones from end to end, never in pieces. It can be dry only if it drains less than 1.5 km² and no lake, waterfall or stream with water feeds it: about a third of those are, two thirds in a canyon (our choice).

**How rivers grow.** The flow of a river is the rain that falls on the land above it. We take the same runoff everywhere, so the flow $Q$ is proportional to the drained area $A$. Where two streams meet, the flows add up, not the widths:

$$Q_3 = Q_1 + Q_2, \qquad w = 4\sqrt{A} \quad \Rightarrow\quad  w_3 = \sqrt{w_1^2 + w_2^2}$$

with $w$ in metres and $A$ in km²: 1.3 m for 0.1 km², 4 m for 1, 13 m for 10, 40 m for 100. Two rivers of 10 m make one of 14 m, not of 20: the larger river is also deeper and faster. The square root of the flow is the classic downstream relation of Leopold and Maddock (1953). Studies since then found exponents from 0.3 to 0.9 for width against flow, and 0.22 to 0.38 for width against area in small streams of the United States, so ours grow faster than those. The factor 4 is our choice. A stream starts thin and reaches its width in the first 260 m, unless a lake feeds it. Maps with cells over 60 m keep $6.5 A^{0.42}$.

**Flat water.** The level is taken from the lower of the two banks and only goes down along the course; across the river it is the same from side to side. On steep ground it follows the bed down without steps, with white water and small waves that are only drawn. A river that enters or leaves a lake meets it at the level of the lake.

**Smooth banks.** A stream can be narrower than a texel of the map (8 m), so its edge is not read from a picture. Each texel only says which point of the stream is near, and the distance is measured from a smooth curve: around every point a parabola from the middle of one piece to the middle of the next (a quadratic B-spline). The water is where the distance is less than half the width, so there are no gaps and no teeth in the bends, and where two streams meet their waters join. The program and the shader do the same sum.

**The last erosion.** Lakes and falls change the ground the rivers had made, so the rivers work once more, from the top down. First gravel fills the hollows in front of a bump across a stream, up to 6 m. Then the beds are cut in 6 steps with the stream power law (Howard, 1994), solved from the mouth upwards as in part 3:

$$z_i \leftarrow \frac{z_i + F z_{down}}{1+F}, \qquad F = 0.16\sqrt{A} (1-0.7 k)$$

with $A$ in km² and $k$ from 0 (earth) to 1 (hard rock or canyon). A bed never sinks more than $\min(5,\ 1.2+0.8\sqrt{A}) (1-0.6 k)$ metres, and less just below a lake, which has already caught the stones that do the cutting. Then the banks give way, up to 7 cells from the water: where the slope to a neighbour is over the angle of rest, 30% of the excess slides down, 24 times:

$$\tan\theta = 0.5 + 0.7 k$$

So banks of earth open wide (27°) and are then rounded, and gorges stay where the rock is hard (50°). No point sinks more than 12 m: more would mean that something is wrong with the river, not with its banks. The factors, the limits and the two angles are our choice.

`node test.js waters` checks that flows add up at the confluences and no river shrinks on its way down, the water has no gaps, its edge is smooth and it is flat from bank to bank (a few points in a hundred may differ), no road ends on an unfinished bridge, the shore holds the water all around, no house or road is in a lake, dams follow the rules above, falls are true steps and rivulets are thin.

## High mountains

![Ice and frost on a range that rivers have already cut](examples/gen_2_refine.gif)

Rivers alone give smooth, sharp-ridged slopes. Above a height $h_0$ (54% of the highest point) frost and ice take over, in `src/crags.js`. With $E$ the height left above $h_0$ and $u=(h-h_0)/E$:

1. **Ice.** Every cell above the snow line adds ice, every cell below it melts some: $Q_{down}=\max(0, Q+a)$ with $a=A_{cell}$ above the line and $a=-5A_{cell}(h_{line}-h)/0.3E$ below. Cells are visited from the highest down. Where ice flows it digs a round-bottomed bed of width $170 Q^{0.33}$ m and depth up to $95 Q^{0.3}$ m.
   The bed always goes down towards the end, the tongue gets thinner before it stops, and every hollow without a way out is filled up to its rim: ice leaves no pits.
2. **Melt water.** Where the ice ends, its water is added to the upstream area used for the rivers. The streams it feeds come to light at the foot of the rock, not among the walls, and side streams shorter than 600 m are left out.
3. **Walls.** The rise $E w(u)$ is zero at the foot, grows as $(u-0.12)^2$, then goes on straight. This stands the faces up. Rock splits along joints, so the plane is cut into cells around random points: each block gets its own height, and the borders between blocks are deep clefts.
4. **Scree.** From the foot of each wall a cone spreads downhill at the angle of rest, $z=\max_i(z_i-0.66 d_i)$, larger below the clefts.
5. **Cover.** Woods stop at about 0.8 $h_0$, then pasture, scree and rock. Snow needs height, a hollow or a north face, and slides off steep ground.

Land well below $h_0$ is not touched: `node test.js high` checks it.

**How high the walls are.** Measured on real 25 m elevation data, on the upper 40% of each map:

| | Dolomites (Sella) | Alps (Valtellina) | Generated, three seeds |
|---|---|---|---|
| Steeper than 45° | 21% | 7% | 7 to 11% |
| Middle slope | 30° | 32° | 32 to 36° |
| Height above the 375 m around, 1 point in 100 | 184 m | 109 m | 106 to 121 m |
| Local tops per km² | 3 | 1 | 10 to 19 |

The generated ranges are close to the Alps of Valtellina, and gentler than the walls of the Dolomites. **The gap:** they still have too many small tops, about half as many as in the last version.

**Rock.** Where frost has broken the ground it is bare rock, down to the foot. *Broken* is measured by the bend of the ground, $|z_{i+d}+z_{i-d}-2z_i|/2d$, averaged over the neighbours. A smooth ridge keeps its grass.

## The look of the houses

`src/houses.js`. The town plan only gives each building a rectangle, a height and a use. The look is drawn afterwards from `random(seed of the building)`, so the same map always gets the same houses.

- **Style from the place.** The real place a map is modelled on picks one of 15 ways of building: wooden chalets in the Alps, coloured boards in Norway, flat-roofed earth houses in the canyon, stilts in Tahiti and the Amazon. Each has its own walls, roofs, shapes, windows and eaves. The colours are chosen by eye, not measured.
- **Shape.** Box, L, T, U, stepped, terraced row, set-back top floor or tower for houses; slab, terrace, arcade or wings for blocks of flats. A shape is only used where it fits in the rectangle.
- **Windows.** A wall of length *L* gets `round(L / 3.2)` equal bays, and a floor is 3.1 m, so the windows line up on every floor.
- **Neighbours.** A house is drawn again, up to 6 times, while one within 38 m looks like it.
- **Centre and edge.** Shops and rows are likely in the centre, gardens and garages outside it.

`node test.js houses` checks that the same seed gives the same houses, the walls stay inside the plot, every home has a door and no two alike stand within 30 m.

## The height of a road along its way

A road should not follow every bump, nor fly over the valley. Along the chosen route the height at each point is the one that makes the whole road cheapest, found by dynamic programming:

```math
F_i(z)=c(z-g_i)+\min_{|z-z'|\le s \Delta}F_{i-1}(z')
```

$g_i$ is the ground, $s$ the steepest grade for that kind of road, and $c$ the price of what is needed there: bank, bridge, cut or tunnel. The heights at both ends and the clearance over rivers are fixed. On one test map, motorway bridges over dry land went from 4.6 km to 0.3 km. Afterwards every piece of road is compared with the rivers, and any piece that touches water becomes a bridge.

**Bends.** After the line is smoothed, a bend tighter than its kind of road allows is opened: the point of the bend is moved towards the middle of its neighbours until the radius is at least

| Lane | Local road | Main road |
|---|---|---|
| 18 m | 30 m | 75 m |

On a bridge or a high bank the least radius is 2.6 times larger: nobody builds a hairpin on piers. On six test maps the bends that were too tight went from 4–108 each to 0–6, the ones left all on bridges.

## The road graph

![The road graph of a map](examples/new_graph.jpg)

Every end of a road that lies on another road is a node, and each road is cut there. A town is tied to the nearest point of the network. Travel time is length divided by the speed of that kind of road, and `route` finds the quickest way with Dijkstra's method.

## Data on demand

`src/data.js`. A map is made in three stages, land, then roads and towns, then economy, and `request` stops at the last one that what you ask for needs. Rivers of a mountain map take 3.7 s instead of 18.5 s. The dams depend on the towns, so the land is always made as if people will come, unless `people: false`: that is why pieces asked for at different times fit together.

- *Heatmaps* hold true units, one number per cell. *People per hectare* shares the people of each town among its homes by their floors, and spreads each home over the 150 m around it.
- *Rivers* become a graph by cutting every course where another joins it. Each stretch has its length, fall, mean slope, width, flow and order.
- *16-bit pictures* use the whole range from the lowest to the highest value, which are written in the `.json` next to them.

The 2D maps of the viewer draw these same numbers. On one map all 16 heatmaps were compared with the data cell by cell: the values under the mouse were equal in 398 points of 398, and the colours differed in less than 0.1% of the cells, apart from the cells under the wind arrow and 1.4% on the map of the flow, where a logarithmic scale is smoothed.

## A real place

`src/real.js`. No simulation here: the same data always give the same map, and the result has the same fields as a generated one.

- *Where things are.* Longitude and latitude become metres on a plane touching the Earth in the middle of the frame: $x = R\cos\varphi_0 (\lambda-\lambda_0)$, $y = R (\varphi_0-\varphi)$. At the edge of 15 km the error is about 0.1%.
- *Heights.* Read between the pixels in straight lines, one every 25 m. When there is no sea in the frame the lowest ground is moved near zero and the shift is kept in `datum`.
- *Sea.* Coastlines have the land on their left. They are drawn as walls on the grid and the sea is poured in from their right side.
- *Water.* A lake gets one level. The viewer draws the water of a river so that it only goes down towards the mouth; the heights in the files stay those of the measured ground, which may have small steps.
- *Wide water.* A river, dock or harbour drawn with its banks keeps them: its outline is filled on the grid and gets one level, that of the sea when it touches the sea on low ground. Only a river drawn as a line becomes a ribbon, never wider than 1.7 times the water measured around it.
- *Cliffs.* Beside a line drawn as a cliff the measured height changes slowly over about 200 m. The line is walked in steps of half a cell, and position, drop and strength are averaged along it with triangular weights, over 2.5 cells for the position and 4 for the rest. At each step, with $n$ the normal towards the high side, the drop is $D = h(p + 4.4 n) - h(p - 4.4 n)$ in cells, and $D'$ is the sum of the two drops farther out, from 4.4 to 8.8 cells. The strength $w$ grows smoothly from 0 at $D/D' = 1.05$ to 1 at 1.7; a written height of the cliff counts too. A cell at signed distance $d$ from the line, $|d| < 6$, looks at the ground $t = 4.4 + 0.27 |d|$ cells away, $H$ on the high side and $L$ on the low side, and becomes

$$h' = h + w \big(L + (H-L) S(d) - h\big)$$

  where $S$ is a smooth step from 0 at $d=-0.75$ to 1 at $d=0.75$: foot and rim are 1.5 cells apart, the least a grid can hold without teeth. Beyond that band a cell only rises on the high side and only sinks on the low side. Half of the change is then blurred over 3 × 3 cells. Lines shorter than 5 cells are left out. Where the drop is above 12 m, paths and houses within 1.45 cells of the line move to 1.5 cells from it, on their own side, and a path that crosses the line is cut there.
  No wall can stand where cars drive or houses crowd: $w$ is multiplied by a smooth step of the distance from the nearest road, from 0 at 1.5 cells to 1 at 4.5, and by one that falls to 0 when the houses in the 5 × 5 cells around go from 2 to 7. Beside the sea the first point of land is at most 14 m high, and the next ones 38 m more for each cell of distance.
- *Roads on slopes.* A height wrong by 10 m sideways, on a side of 45°, is wrong by 10 m upwards. Along each road for cars the ground is read every half cell and averaged over 9 readings, about 100 m. Then the grade is limited to $g$, from 6% for a motorway to 16% for a street: with $h_i$ the averages and $s$ the step, the level is half the sum of $\min_j (h_j + g s |i-j|)$ and $\max_j (h_j - g s |i-j|)$. Cells within 1.05 cells of the road take that level, those up to 2.7 cells take a part of it, weighted by $(d^2+0.06)^{-2}$ where roads are close together. Five rounds let roads that meet agree. Only where the ground slopes more than 6%, in full from 16%. On the main roads of Positano the length steeper than 25% goes from 41% to 2.5%.
- *Flat from side to side.* Across a road the level is the highest of the ground at its middle and at its two edges, and at least 0.45 m above the water of a lake or of the sea within one cell. Outside the edge a bank goes down at 45° until it meets the ground.
- *Tracks of earth.* Their bridges are left out, unless somebody wrote that they are paved, and what lies inside water, on a grid of 5 m, is cut away.
- *Paths too steep.* A path is cut where the ground is steeper than 45°, or where it would climb more than 45% over one cell (100% for stairs). Pieces shorter than 4 cells left between two cuts go too. In the three mountain places used for the tests no path is steeper than 45% any more.
- *Pools.* Their water is level, at the highest ground around the edge, with a wall on the lower side. Where that wall would be more than 5 m high the pool is left out.
- *Too steep to build.* A house is left out where the plane through its corners leans more than 33° ($|\nabla h| > 0.65$), or where one corner is more than 10 m above another. In Positano 442 of 1,641 go, in Cortina 18 of 2,654: the measured heights blur the terraces people cut there.
- *Cars.* A car keeps at $\min(k,\ W/2-1.25)$ metres from the middle of a road of width $W$, with $k$ its usual place for that kind of road (2.1 to 2.6 m). One-way roads up to 7 m have a single lane in the middle. Parked cars stand only in car parks, where the whole bay lies inside the drawn outline and at least 3.2 m from the edge of any road.
- *Houses on slopes.* Where the ground under a house differs by more than 4 m, its floor goes down into the hill, and a base still higher than 5 m on the lower side becomes up to 4 more floors. They do not count for the people.
- *Houses and streets.* For a street of width $W$ that nobody wrote, take the distances from its middle to the outlines that lie on it, on their own side. If they are more than 5, the width becomes twice their first quarter less 0.3 m, never below 3 m. A house still on it is pushed away from the middle of the street by $W/2 + 0.6 - d$ metres, with $d$ the distance of its most intruding point, up to 5 times and 12 m in all. When that is not enough it stays where it was: it may be a passage under a building. In a frame of 15 km around Newport, Melbourne, with 59,336 houses, those that touch the edge of a street go from 2,063 to 125.
- *Drawing a city.* Houses are kept by squares of 320 m, in three versions. Full within 640 m, simple within 1,900 m, plain boxes beyond; past 3,600 m only the largest boxes, a share $\max(0.25,\ 3600/D)$ of them at distance $D$. The near versions are made in pieces of 40 houses, for at most about 6 ms a frame.
- *Roads.* Ways are cut where they share a point; at each crossing the straightest pair goes on as one road. Bridges and tunnels are those marked on the map, lifted or sunk to clear what they cross.
- *Houses.* All those of Overture Maps in the frame, read from its vector tiles; when that archive does not answer, the 30,000 of OpenStreetMap nearest the middle. The smallest rectangle around the outline is compared with it. Above 87% of its area the house is drawn as that rectangle, otherwise with its true outline. Height or floors come from the map when written; if not, from the kind of building and its size.
- *People.* Floor space of the homes divided by 52 m² each. It is an estimate, written as such; the population next to a name is the one in OpenStreetMap.
- *Plants.* Woods and fields are those drawn on the map. Woods are guessed from the climate only where nobody drew any, fields never. Where rain is less than a fifth of what the air could drink, the ground is desert.

## Strange things

`src/oddities.js` hides 100 kinds of objects, a third each for lakes, woods and mountains. No list of places is saved: `place(map)` finds them again each time, at least one on every map.

- *Rarity.* Each thing has a weight, and is drawn with probability $w_k / \sum w$ from a random number that comes from a hash, by looking it up in the table of running sums.

| Rarity | Things | Weight, real places | Weight, invented maps | Share, real | Share, invented |
|---|---|---|---|---|---|
| common | 50 | 60 | 60 | 79.6% | 80.1% |
| uncommon | 25 | 22 | 22 | 14.6% | 14.7% |
| rare | 15 | 12 | 12 | 4.8% | 4.8% |
| epic | 7 | 5 | 2 | 0.93% | 0.37% |
| legendary | 3 | 1 | 0.25 | 0.08% | 0.02% |


- *One manager for all maps.* The Earth is cut into squares of 0.0036° of latitude (400 m) and as wide in metres, with the step in longitude fixed within each degree of latitude. One hash of the square $(j, i)$ draws the thing, a second gives up to 60 points in latitude and longitude, a third turns it. Only squares wholly inside the map count.
- *Real places* take the first free point: choosing the prettiest would change with the frame.
- *Invented maps* get an origin between 85° south and 85° north from a hash of seed and type, and take the best hidden point: by a lake, then in a wood, a park or high up. Squares with only open fields are skipped, unless fewer than 10 things are left. On maps of 100 km the squares are 20 times wider, on those of 1000 km 182 times.
- *Free* means out of rivers, lakes, reservoirs, ponds and sea, off roads, houses and the walls of dams, and not steeper than 42°. On invented maps bare rock and slopes above 20° are used only when nothing better is found.
- *Woods.* Where people live, a point is in a wood if in its cell and the four beside it $w (1 - b) > 0.55$, with $w$ the share of wood left by the fields and $b$ the share of buildings. Elsewhere the natural wood counts. Within 60 m of a strange thing one tree in five is left out, and all of them within 4 m.
- *How well it repeats.* Moving the frame by about 500 m on three real places, 136 of the 138 shared squares keep the object at the same point within 1 m, and all keep the same object. The other 2 move because the ground is measured on another grid.

`node test.js oddities` checks that names and shapes are all different, the rarities come out as in the table, every type of map hides at least one, the places repeat, and nothing stands in water, on a road or in a house.

## Water in the viewer

Flow between two cells follows Bates, Horritt and Fewtrell (2010), with Manning friction:

$$q' = \frac{q + g h \Delta t S}{1 + g \Delta t n^2 |q| / h^{7/3}}$$

where q is the flow per metre of width, h the depth of the flow, S the slope of the water surface and n the roughness. A cell never gives more water than it holds.

## How much to draw

Code: [src/power.js](src/power.js), run `node test.js power`.

The level (0 to 3) sets what is made once: size of the tree pictures, smooth edges, how many pieces of fine ground, houses and woods stay in memory. On the opening map, in a phone-sized window, the memory asked of the card went from 162 MB at most to about 91 MB.

A governor then follows the time between frames. It takes the median of 14 frames, less half of the pause asked for between them, so one slow frame changes nothing:

- above 36 ms it goes down one step, two above 60 ms, three above 110 ms;
- below 25 ms for 150 frames in a row it goes up one step;
- if going up made it slow again within 200 frames, that step gets a mark, and with two marks it is not tried again. Without this it would swing for ever.

Each step multiplies the sharpness by *s* and the richness of trees and details by *r*, from (1, 1) down to (0.5, 0.4). The points to colour follow *s*², and colouring the ground is most of the work: in one mountain view it took 48 of 55 ms, against 1 ms on the processor. So below the high level the ground also has one layer less of fine relief, shorter mirrors in the water, and no river banks worked out where no river is near. On the same computer and window size that view went from about 55 to 21 ms at the low level.

Two more things matter near the ground. Roads and houses are one mesh, sorted by squares of 640 m, and only the squares in view are drawn. And no surface of it asks for a "flat" value, the same on a whole triangle: Apple graphics chips take that value from the other end of the triangle than the web does, so the browser has to write the list of points again, which here could mean 10 MB for every frame.

A phone is never asked for more because it is fast: speed says nothing about memory, and a browser closes the page for memory. At the two lowest levels every piece of fine ground has a quarter of the points, and houses get their details at half the distance or less.

## Order among the streets

A town is a tree of ways. Every street gets the width of the widest path that leads to it from a real road: `w(street) = min(own width, max over its neighbours of w)`, worked out from the roads outwards. So a way can only become narrower as it goes deeper, and a street that is reached by a track only is a track.

Where three ways meet and the two widest do not go straight on (the angle between them is less than 130 degrees), a small roundabout of 9 m is laid. A house that stands in the middle of a way is not built; a way that only reaches a house stops at its wall.

The price of a motorway viaduct of height `h` grows with `0.03 (h - f) + 0.003 (h - f)^2`, `f` the height where a bank of earth would do. A tunnel more than 20 m under a stream needs no room for its floods. Otherwise one stream high up could keep a motorway on piers for 3 km; this way it goes under it and comes out on the ground.

## Dynamic density

Code: [src/finer.js](src/finer.js). The result is in `t.finer`; `reader(t)(x, y)` gives the metres to add to the coarse ground.

The maps of 100 km and 1000 km keep a coarse grid of step $C$ (111 m or 1 km) for climate, rivers, roads and towns. Then erosion runs once more on a grid $K = 4$ times finer, and only the difference from the coarse ground is kept, where there is one.

![White: points every 111 m. Orange: the added ones, every 28 m](examples/density_points.jpg)

**Start.** The coarse heights are enlarged with Catmull-Rom interpolation. The valleys of a coarse grid run along its axes, so the surface is bent by a smooth noise, by up to about one cell. Then the slopes $s$ get a first unevenness, from which the water chooses its ways:

$$\Delta z = 0.16 \cdot 111 \cdot \min(0.7, s) \cdot n(x, y), \qquad \Delta z = 0 \text{ where } s < 0.015$$

**Ten rounds of rain.** Each point drains to its steepest neighbour $j$ at distance $L$, and from the sea upwards

$$z_i \leftarrow \frac{z_i + f z_j}{1 + f}, \qquad f = 0.9 \cdot d \cdot P \cdot k_i \cdot \frac{\sqrt{\min(A_i, 3 \text{ km}^2) - A_0 k_i}}{L}$$

with $A_i$ the area upstream, $k_i$ the softness of the rock, $d$ = 28 m, $P$ = 0.0025 and $A_0$ = 6000 m2, the area a gully needs to begin. No slope stays steeper than $\max(0.62, 0.85 s + 0.2)$. Then soil creeps: hollows fill twice as fast as ridges wear down.

**Same mountain as before.** After each round the mean height lost around each coarse point is given back, spread over the fine ones. So ranges and valleys stay where they were, and only the shapes smaller than a cell change.

**Where it may show.** A weight from 0 to 1 is zero on roads, houses, water and banks and reaches 1 about two and a half cells away. Near a river the ground is also held between two limits that rise from the level of the water, so a stream never has lower ground beside it because of the finer points.

**What is kept.** The difference is stored in squares of 32 × 32 cells, in steps of 3 cm. A square that nowhere changes by more than 0.6 m is dropped. Three maps of 100 km, from 0.54 million coarse points:

| Map | Cells that change | Points in all |
|---|---|---|
| `mountains` 4 | 95% | 9.6 million |
| `fjords` 635940 | 67% | 8.3 million |
| `coast` 206866 | 53% | 6.8 million |

![Orange: where the ground changes, darker and stronger for more metres. Grey: where the coarse points are enough](examples/density_where.jpg)

**1000 km.** Lengths and heights are divided by the same number, 9, so slopes stay and the same rules hold on points 250 m apart, with $P$ = 0.02 and a steepest slope of 0.9. Valleys one to five km wide are missing from a grid of 1 km, and real mountains are made of them: hills of that size are added first, as high as the land is rugged. Near the camera a second pass works on windows of 16 cells, with a point every 31 m. Each window is made when it is needed, always the same for the same seed, and fades into its neighbours.

**Streams on the coarse grid.** At 100 km a stream that follows the cells can lie tens of metres above the bottom of its valley. So each line slides sideways towards lower ground, ten times, smoothed each time. A point is still bad if the ground beside it is more than 7 m lower, or if it would need a cut deeper than 9 m. A small stream with more than 22% of bad points is left out, or only its upper part if the rest is good. Rivers with more than 90 km2 upstream always stay. In `fjords` 635940 this removes 26% of the length of the streams, in `mountains` 4 and `coast` 206866 1%.

**Checked against real land.** Windows of 15 × 10 km with more than 1500 m between top and bottom, read every 25 m: 9 real places, 20 windows from the three maps above. Unevenness is the mean of $|z_1 - 2 z_2 + z_3|$ for three points in a row at that distance. Middle values:

| | Real | 111 m only | Dynamic density |
|---|---|---|---|
| Median slope | 26.3° | 26.0° | 25.0° |
| Slope of the steepest tenth | 41.9° | 39.2° | 42.3° |
| Spectral slope (high: small shapes are missing) | 5.4 | 6.2 | 5.1 |
| Streams, km per km2 | 1.89 | 1.54 | 1.79 |
| Unevenness over 600 m | 185 m | 189 m | 195 m |
| Unevenness over 150 m | 28.9 m | 31.1 m | 34.6 m |

Streams, steep slopes and spectrum come closer to the real ones, and the large shapes stay as they were. Over 150 m the ground was already a little too uneven and is now more so.

At 1000 km one mountain zone of 150 × 99 km, read every 250 m, went from a spectral slope of 10.2 to 5.6 (Alps, Andes, Himalaya and Caucasus: 4.5 to 5.1) and from a median slope of 9° to 18° (21° to 23°).

## Maps of 100 km

Roads and towns are planned on the coarse grid, where one point of the ground stands for 111 m, so the same rules need other limits:

- The towns come first, by the rank-size law. Then the villages, one every `15 / (0.15 + 0.8 * fertility)` km2 of land, in the best places that are left, with at most 1400 people.
- Two webs of links. Towns are joined to towns (motorways and main roads); every village is joined to its neighbours (local roads and lanes). The second web is laid after the first and pays less on a road that is already there, so small roads run into the great ones.
- A road does not go straight up a steep side: above 7.5% for a motorway, 10% for a main road and 15% for a small one the step is forbidden and the way goes around. A village that no road can reach is not built.
- Within 220 m of a road the ground costs 2.5 times as much, so two roads do not run side by side. For a small road a bridge over a wide river costs five times as much as for a main one, so it goes to the bridge that is there.
- The way is searched inside an ellipse around the two ends, not on the whole map: the same result in a fraction of the time.

## Great cities

On maps of 100 and 1000 km the land decides whether it carries a great city, a middle one, or only towns with their works on one side. Nobody chooses. Each city keeps its reason in `people.places[].why`, and the viewer shows it under Info.

![A great city by a river: towers, blocks, rows of houses and works](examples/city_great.jpg)

### How many people

The rule is read from the real world. We cut the land of the whole Earth into about 20,000 pieces of 100 × 66 km. For each one we took the climate (Köppen's classes, from monthly means of temperature and rain), how much sea it has, and the people of its largest city. That gives, for every climate and with or without sea, a curve

$$P = Q_{c,s}(u), \qquad 0 \le u \le 1$$

where *u* is the share of pieces that are emptier. Some points of it, in thousands of people:

| Climate | With sea: half / 9 in 10 / 98 in 100 | Inland: half / 9 in 10 / 98 in 100 |
|---|---|---|
| Temperate, humid | 77 / 1201 / 7872 | 33 / 511 / 2107 |
| Mediterranean | 87 / 877 / 2938 | 56 / 450 / 1798 |
| Continental | 50 / 742 / 7102 | 21 / 331 / 1434 |
| Savanna | 55 / 679 / 3018 | 18 / 180 / 973 |
| Rainforest | 36 / 411 / 1653 | 0 / 79 / 527 |
| Steppe | 20 / 472 / 1303 | 0 / 119 / 723 |
| Desert | 0 / 242 / 1068 | 0 / 32 / 355 |
| Boreal | 0 / 0 / 181 | 0 / 0 / 80 |

A zero means that less than that share of the pieces has a town of 15,000 people.

The biome of the ground gives *c*. The seed gives *u*, between .72 and 1 at the normal setting: the fuller quarter of the real pieces, because a map is made to be visited. With few people it is between .2 and .8, with many above .93. The second, third and fourth city follow the shares measured in the same pieces: half of them are below .19, .07 and .02 of the first. A map of 1000 km holds up to 100 such pieces, so its *k*-th city is the one at

$$u_k = 1 - \frac{k}{n}$$

with *n* the number of pieces that are land, and twelve cities at most.

### Where, and what kind

A place for a city needs flat ground. Around 90 real cities above 700,000 people, the land flatter than 12.5% within 8.5 km measures 212 km² in the middle case, and 95 in 100 have more than 104 km². So below 104 km² no great city starts, and a city never has more than 11,000 people per km² of flat ground.

| People | What is built |
|---|---|
| above 700,000 | a **great city**: towers in the middle, then blocks, rows, houses with gardens, works, motorway ring |
| 110,000 to 700,000 | a **mixed one**: an old town with bent streets in the middle, planned quarters around it, a small business centre, works |
| below | a **town** as on the small maps, with its works on one side |

Five plans are taken from real cities. Each gets a score from the flat ground *A*, the distance from the sea, the climate and the people, and the highest wins:

| Plan | It wins where |
|---|---|
| New York | there is water near and little flat ground |
| Melbourne | the ground is flat on every side, and the climate dry or warm |
| Paris | it is inland, in a cool and green country |
| Barcelona | the climate is Mediterranean and the room is little |
| Tokyo | it is a wet plain by the sea with millions of people |

We gave the rule 27 real cities. It picks the plan we had written down for 18 of them. The others are mostly on the edge between two: it takes San Francisco for a Barcelona and Houston for a Paris. The weights are set by hand, not fitted.

### The plan

The streets start as a regular net, of squares or of rings and spokes, turned along the nearest shore or river. Farther from the middle a smooth noise bends it. In a mixed city the same net is pulled hard near the centre, so the old town and the new quarters are one piece:

$$\mathbf{x}' = \mathbf{x} + v(d) \mathbf{n}(\mathbf{x}), \qquad v = \text{clamp}(1.5 - d / r_0)$$

with *d* the distance from the middle and *r*₀ the radius of the old town, 900 to 1900 m. What a block is for depends on *d*, after Alonso: who pays most is nearest. The number of business centres grows with people to the power .64 (Louf and Barthelemy), the radius is 7 m times the root of the people (Lemoy and Caruso). Motorways stand 8 m above the streets and come down to the ground at the edge.

### Checked against real cities

| | Real | Generated |
|---|---|---|
| Middle of a great city, ground covered | Melbourne 54%, Chicago 47%, New York 60% | 41% |
| Heights there: half, 9 in 10, highest | Melbourne 20 / 83 / 253 m | 26 / 71 / 179 m |
| Streets there | 23 to 25 km per km² | 11 km per km² |
| Ground covered 2 to 3 km out | 11 to 37% | 14% |
| Buildings per hectare there | 3 to 16 | 6.4 |

The real ones were measured on open maps of New York, Chicago and Melbourne, the generated one is coast, seed 1, with 909,000 people. It has fewer streets and fewer, larger buildings than a real city: a computer could not draw them all.

## World styles in the viewer

A style draws the finished picture twice: first the scene, on a picture of its own that also keeps the distance $z$ of every point, then one pass over it.

**Outlines.** On a flat surface, however tilted, $1/z$ changes linearly across the screen. So for two opposite neighbours $a$ and $b$ of a point $m$

$$e = \frac{\left|\frac1{z_a} + \frac1{z_b} - \frac2{z_m}\right|}{\max\left(\frac1{z_m}, \frac1{z_a}, \frac1{z_b}\right)}$$

is zero inside a plane and large where one object ends and another begins. Four directions are tried and the largest wins; ink starts at $e = 0.035$ and is full at $0.11$.

**Steps of light.** With brightness $Y$ and $n = 5.5$ steps, the colour is multiplied by $Y'/Y$, where $Y' = (\lfloor nY \rfloor + s(nY - \lfloor nY \rfloor) + 0.45)/n$ and $s$ is a short smooth ramp, so the edges of a step do not flicker.

**Hatching.** Lines are fixed to the ground, not to the screen. Their spacing is a power of two in metres, near nine pixels at that distance; the two nearest powers are blended, so the lines neither swim nor jump when the camera moves.

**Paint.** Around each point four squares of 3 × 3 pixels are compared, and the mean of the one with the least variance is used: colours become flat and the edges stay sharp.

**Wet ground.** Where the normal of the ground has $n_y > 0.955$, the view ray $v$ is reflected, $r = v - 2(v \cdot n)n$, and followed in at most 18 steps, each 1.38 times longer than the one before. At every step the point is put back on the screen; if the picture has something slightly nearer there, that colour is the reflection. It is added with strength $0.10 + 0.75 (1 - \cos\theta)^3$, times how wet the spot is, and fades out between 500 and 1100 m.

**Where the big things stand.** The map is divided into squares of 340 m. In each one a number made from the seed chooses the thing, and up to 14 points are tried until one is dry, not too steep and away from roads, houses and hidden things. The landmark is the best of 420 points around the largest town: high, almost flat and close.

## Trees in the viewer

Code: [src/trees.js](src/trees.js). A map can show many thousands of trees, so each one is a single flat picture turned to the camera. Ten kinds are built leaf by leaf when the page opens and photographed from 32 sides: 8 around, at 8°, 33°, 58° and 83° above the ground. A tree on the map mixes the three photographs nearest to where the camera is.

Mixed as they are, the pictures would fade into each other like ghosts. So every point of the flat picture is first moved onto the crown, thought of as an egg of the size measured on that kind, and looked up in each photograph where that photograph saw it. The leaves then turn with the tree. The sums are done on a tree one unit tall and wide, and stretched afterwards, so wide trees do not bend. The nearest trees, up to 36 and fewer on weak devices, are drawn leaf by leaf.
