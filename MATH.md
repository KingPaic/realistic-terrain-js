# The maths

The terrain is not noise. Noise only decides where land rises and how hard the rock is; the valleys, ridges and river network come from solving an erosion equation.

## 1. Rivers against uplift

Height $z$ changes because land rises and rivers cut it:

```math
\frac{\partial z}{\partial t} = U(x,y) - K(x,y) (A + A_0)^{m} S^{n}, \qquad m = 0.45,\; n = 1
```

| Symbol | Meaning |
|---|---|
| $U$ | uplift: strong along the mountain ranges, weak elsewhere |
| $K$ | how easily the rock erodes, $0.02 \cdot e^{c \cdot \text{noise}}$ with $c$ from 0.55 to 1.1: hard and soft areas |
| $A$ | upstream area, the land draining through the point (m²) |
| $A_0$ | hillslope area, 0.011 to 0.042 km² depending on the type: below it there is no real stream |
| $S$ | slope towards the next point downstream |

This is the *stream power law*. Where $U$ balances erosion, the slope of a river is

```math
S = \left(\frac{U}{K}\right) (A + A_0)^{-0.45}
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
F_i = \frac{K_i (A_i + A_0)^{0.45} \Delta t}{L_i}, \qquad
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

**Valley floors.** Large rivers carve a nearly flat strip whose half width in metres grows with the area in km²: $w = 82 \cdot A^{0.42}$, up to 330 m (narrower on islands).

**Hills.** Strong creep (smoothing after every step) gives broad slopes. River sediment then buries the valley floors under a gently sloping plain $p$, through a soft maximum:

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
z_i = \min\left(z_{\text{plateau}},\; z_{r(i)} + k_s A_i^{-0.45} L_i\right)
```

The rock is a stack of layers, hard ones steep and soft ones gentle, with a flat step now and then. From each channel the wall climbs layer by layer, which makes cliffs and benches at the same height on both sides.

**Meanders.** The main river of `amazon` follows a sine-generated curve: its direction, not its position, swings with the distance $s$ travelled,

```math
\theta(s) = \theta_0 + \omega \sin\!\left(\frac{2\pi s}{\lambda}\right)
```

The wavelength is 11 times the river width, close to what real rivers do. The river of `canyon` swings with noise instead of a sine, so its bends differ in size.

**100 km and 1000 km.** The same erosion runs with more ranges and a much smaller $A_0$, then lengths and heights are stretched to the real size. It is a shape model at that scale, not a physical one.

## 8. How it was checked

Generated and real maps go through the same measures: slopes, height distribution, radial Fourier spectrum, stream density and branching, river concavity, valley cross-section and coastline fractal dimension. `comparison.html` shows them side by side, with the ones that miss in red.

Known misses: rivers are too concave (steep at the top, flat at the bottom), canyon walls are more ragged than real ones, and islands have ridges that are too regular.

## References

- J. Braun, S. D. Willett, *A very efficient O(n), implicit and parallel method to solve the stream power equation governing fluvial incision and landscape evolution*, Geomorphology, 2013.
- R. Barnes, C. Lehman, D. Mulla, *Priority-Flood: An optimal depression-filling and watershed-labeling algorithm for digital elevation models*, Computers & Geosciences, 2014.
- G. Cordonnier and others, [*Large Scale Terrain Generation from Tectonic Uplift and Fluvial Erosion*](https://hal.archives-ouvertes.fr/hal-01262376), Computer Graphics Forum, 2016.
- W. B. Langbein, L. B. Leopold, *River Meanders: Theory of Minimum Variance*, USGS Professional Paper 422-H, 1966.

## Big maps

At 100 km and 1000 km the same erosion law runs on a map with a direction: one side is mountains, the opposite side is the sea or a plain, and the other two sides are divides, so water can only leave from the low side. Plateaus are only cut where the upstream area passes a threshold, which leaves flat tops between the canyons.

Lowland rivers meander with the sine-generated curve of Langbein and Leopold (1966): the direction swings along the course as

$$\theta(s) = \omega \sin(2\pi s / L)$$

with some noise on both numbers. Each bed is then laid a few metres below the real plain and always descends, so the water cannot take a short cut.

## Water in the viewer

Flow between two cells follows Bates, Horritt and Fewtrell (2010), with Manning friction:

$$q' = \frac{q + g h \Delta t S}{1 + g \Delta t n^2 |q| / h^{7/3}}$$

where q is the flow per metre of width, h the depth of the flow, S the slope of the water surface and n the roughness. A cell never gives more water than it holds.
