# Real data in this package

## Heights in comparison.html

The MIT licence covers the code. It does not cover the real heights inside `comparison.html`, which keep the terms of their owners. The generated maps contain none of this data.

All of it was downloaded from [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) and changed: cropped, resampled to 25 m and rounded to the metre, with the sea set to 0.

| Places | Credit |
|---|---|
| Italy, Spain, Greece, Azores | Produced using Copernicus data and information funded by the European Union, EU-DEM layers |
| Norway | © Kartverket, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| California, Utah, Arizona | 3DEP (formerly NED), courtesy of the U.S. Geological Survey |
| Small gaps | GMTED2010, courtesy of the U.S. Geological Survey; ETOPO1, U.S. National Oceanic and Atmospheric Administration |

## Rocks and plants in src/places.js

A small table of shares made by us for 17 real places; it contains no maps. The MIT licence does not cover it.

| Data | Credit |
|---|---|
| Rock types | [Macrostrat](https://macrostrat.org), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and the geological maps it collects. Changed: sampled at 16 to 25 points per place and grouped into seven rock types |
| Land cover | NASA MODIS MCD12Q1 v6.1, year 2022, through the ORNL DAAC web service. Changed: counted by height band and slope |
| Heights used for the bands | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) |

## Roads and towns in src/people.js

No map data is included. The figures quoted in MATH.md were measured by us on roads and buildings © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence.

Rock densities in `src/ground.js` are typical textbook values, not measurements of those places.
