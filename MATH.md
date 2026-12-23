# The maths

The terrain is not noise. Noise only decides where land rises and how hard the rock is; the valleys, ridges and river network come from solving an erosion equation.

## 1. Rivers against uplift

Height $z$ changes because land rises and rivers cut it:

```math
\frac{\partial z}{\partial t} = U(x,y) - K(x,y)\,(A + A_0)^{m}\,S^{n}, \qquad m = 0.45,\; n = 1
```

| Symbol | Meaning |
|---|---|
| $U$ | uplift: strong along the mountain ranges, weak elsewhere |
| $K$ | how easily the rock erodes, $0.02 \cdot e^{0.55 \cdot \text{noise}}$: hard and soft areas |
| $A$ | upstream area, the land draining through the point (m²) |
| $A_0$ | hillslope area, about 0.011 km² (0.022 for fjords): below it there is no real stream |
| $S$ | slope towards the next point downstream |

This is the *stream power law*. Where $U$ balances erosion, the slope of a river is

```math
S = \left(\frac{U}{K}\right)\,(A + A_0)^{-0.45}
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
F_i = \frac{K_i\,(A_i + A_0)^{0.45}\,\Delta t}{L_i}, \qquad
z_i^{\text{new}} = \frac{z_i + \Delta t\,U_i + F_i\,z_{r(i)}^{\text{new}}}{1 + F_i}
```

The points are visited from the sea upwards, so $z_{r(i)}^{\text{new}}$ is already known: one pass over the map, no system of equations.

## 4. Coarse to fine

The river network forms on cells 4 times larger, then the surface is enlarged with Catmull-Rom interpolation to 2 times and 1 time, and eroded again each time. Big valleys come from the coarse grid, small gullies from the fine one, for a fraction of the cost.

## 5. Hiding the grid

On a square grid, water can only leave in 8 directions, and ridges come out straight. Each point is therefore moved at random inside its cell, and $L_i$ is the distance between the moved points. The idea of an irregular river graph is from Cordonnier and others (2016).

## 6. Landslides

No point may stand higher above a neighbour than the critical slope allows:

```math
z_i \le \min_j \left( z_j + s_c\,d_{ij} \right)
```

with $s_c$ from 0.56 (29°) on continents to 1.05 (46°) in fjords. Two sweeps over the map, one each way, apply it like a distance transform. A light smoothing then rounds ridges and valley floors, as creeping soil does.

## 7. What each type adds

**Valley floors.** Large rivers carve a nearly flat strip whose half width in metres grows with the area in km²: $w = 82 \cdot A^{0.42}$, up to 330 m (narrower on islands).

**Fjords.** Where more than 0.7 km² drains, a glacier replaces the river. With $q = A^{0.3}$ (km²), the valley cannot rise above a parabola, which gives the U shape:

```math
z(d) = z_c - 38\,q + 170\,q^{0.8}\,\frac{d^2}{w^2}, \qquad w \approx 210\,q
```

A second formula, $z' = 330 (1 - e^{-z/300})$, flattens the peaks. It never changes which of two points is higher, so water keeps its course.

**Canyons.** The rock is a stack of layers: hard ones climb at 1.28 (52°), soft ones at 0.30 to 0.42 (17 to 23°), with a flat step now and then. From each low point the wall climbs layer by layer, which makes cliffs and benches at the same height on both sides.

**Meanders.** The main river of `canyon` and `amazon` follows a sine-generated curve: its direction, not its position, swings with the distance $s$ travelled,

```math
\theta(s) = \theta_0 + \omega \sin\!\left(\frac{2\pi s}{\lambda}\right)
```

In `amazon` the wavelength is 11 times the river width, close to what real rivers do.

**100 km and 1000 km.** The same erosion runs with more ranges and a much smaller $A_0$, then lengths and heights are stretched to the real size. It is a shape model at that scale, not a physical one.

## 8. How it was checked

Generated and real maps go through the same measures: slopes, height distribution, radial Fourier spectrum, stream density and branching, river concavity, valley cross-section and coastline fractal dimension. `comparison.html` shows them side by side, with the ones that miss in red.

Known misses: rivers are too concave (steep at the top, flat at the bottom), canyons and fjords have too few streams, and there are almost no closed hollows.

## References

- J. Braun, S. D. Willett, *A very efficient O(n), implicit and parallel method to solve the stream power equation governing fluvial incision and landscape evolution*, Geomorphology, 2013.
- R. Barnes, C. Lehman, D. Mulla, *Priority-Flood: An optimal depression-filling and watershed-labeling algorithm for digital elevation models*, Computers & Geosciences, 2014.
- G. Cordonnier and others, [*Large Scale Terrain Generation from Tectonic Uplift and Fluvial Erosion*](https://hal.archives-ouvertes.fr/hal-01262376), Computer Graphics Forum, 2016.
- W. B. Langbein, L. B. Leopold, *River Meanders: Theory of Minimum Variance*, USGS Professional Paper 422-H, 1966.
