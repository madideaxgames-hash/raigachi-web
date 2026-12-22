# Raigachi: two towers in the browser

A 3D district with two towers of 25 and 20 floors. Tap any floor to open it, then an apartment: its card shows the plan, the place on the tower and the view from the balcony. There is day, sunset, night and rain.

This is a finished static page: put the folder on any web hosting and open `index.html` at the address of the site. It does not start from the disk with a double click.

The floor plan, the areas, the heights of the towers and what is sold are only an example. Status and price of every apartment are in `assets/flats.json`; a link like `?flat=1-1803` opens tower 1, apartment 1803.

## Data

- Houses and roads: © OpenStreetMap contributors, Overture Maps (ODbL).
- Ground colours: Sentinel-2 cloudless, https://s2maps.eu, by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0, modified.
- The engine draws with three.js, MIT license (`vendor/three.LICENSE`).

The credits in the corner of the page must stay. The rights to the 3D models belong to their authors.
