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

## Real places in src/real.js, src/tiles.js and src/chooser.js

Nothing of this data is in the package. It is downloaded only when somebody asks for a real place, and goes into the map and into the files exported from it, with these credits written inside.

| Data | Credit |
|---|---|
| Buildings | © OpenStreetMap contributors, [Overture Maps Foundation](https://overturemaps.org/), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/). Overture joins OpenStreetMap with footprints by Microsoft, Google, Esri Community Maps and others: see its [attribution page](https://docs.overturemaps.org/attribution/) |
| Roads, paths, trees, water, land use, cliffs, names, and the pictures of the little map | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/). Fetched from the Overpass API, Nominatim and the tile server of OpenStreetMap |
| Heights | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), with the [credits of each country](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| Temperature and rain, 2022 to 2024 | [Open-Meteo](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: monthly averages |

These are free services run for everybody: ask for places one at a time, not in bulk.

## Rocks and plants in src/places.js

A small table of shares made by us for 17 real places; it contains no maps. The MIT licence does not cover it.

| Data | Credit |
|---|---|
| Rock types | [Macrostrat](https://macrostrat.org), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and the geological maps it collects. Changed: sampled at 16 to 25 points per place and grouped into seven rock types |
| Land cover | NASA MODIS MCD12Q1 v6.1, year 2022, through the ORNL DAAC web service. Changed: counted by height band and slope |
| Heights used for the bands | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) |

## Roads, towns and buses in src/people.js and src/transit.js

No map data is included. The figures quoted in MATH.md were measured by us on roads, buildings, bridges, bus lines, bus stops and land use © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence.

## Fields and woods in src/zones.js

The table of farmland and woods by slope was measured by us in six areas of Italy; it contains no maps.

| Data | Credit |
|---|---|
| Land cover | © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: counted by slope |
| Slope | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) |

`examples/zones_comparison.png` shows the land use of four real towns, drawn by us from OpenStreetMap (© OpenStreetMap contributors, ODbL) and ESA WorldCover 2021 (CC BY 4.0).

Rock densities in `src/ground.js` are typical textbook values, not measurements of those places.

## Climate in src/climate.js

The code holds only a few numbers for each place, worked out by us. No station records or map files are included.

| Data | Credit |
|---|---|
| Temperature and rain of the stations | NOAA GHCN-Monthly v4, public domain |
| Swiss stations | Source: MeteoSwiss, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: averages |
| Climate map in `examples/climate_real_vs_model.jpg` | [CHELSA V2.1](https://www.chelsa-climate.org/datasets/chelsa_climatologies), Karger and others, CC0. Changed: cut out, coloured and shaded |
| Land cover by height in `examples/climate_belts.svg` | NASA MODIS MCD12Q1 v6.1, via ORNL DAAC. Changed: counted by height |
| Relief | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) |

## Cities in src/cities.js

The code holds only a table of shares worked out by us, and the sizes we measured in some real cities. No lists of cities, climate files or maps are included.

| Data | Credit |
|---|---|
| Places and people | [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed: counted by climate |
| Climate | [CRU CL 2.0](https://crudata.uea.ac.uk/cru/data/hrg/), M. New, D. Lister, M. Hulme, I. Makin, 2002, *A high-resolution data set of surface climate over global land areas*. Changed: turned into Köppen classes and counted |
| Relief | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) |
| Buildings and streets of the real cities | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, and [Overture Maps](https://overturemaps.org/). Changed: only counts and sizes |
