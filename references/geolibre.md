# Local GeoLibre Maps and Terrain

Use the scripts shipped with this Skill. Resolve `SKILL_DIR` from the location of this reference (`references/` is one level below it), not from the user's current directory. Keep the current directory at the job location for relative input/output paths.

Prerequisite: [`uv`](https://docs.astral.sh/uv/) on `PATH`. The first run may download Python 3.12, package dependencies, and the terrain engine. Do not register an MCP server, start GeoLibre Desktop, or ask for another model key. If `uv` is missing or downloads fail, report the prerequisite or error; don't silently install system tools or claim a result. Local GIS data is not uploaded by these scripts.

## Create an editable map

```bash
uv run --no-project --python 3.12 --script "$SKILL_DIR/scripts/geolibre_map.py" \
  survey.geojson -o survey.geolibre.json --title 'Survey' \
  --classify elevation --classes 4 --colormap viridis --legend 'Elevation (m)'
```

- Input: local WGS84 GeoJSON FeatureCollections (longitude, latitude; Web Mercator view limits). Verify the source CRS and geometry first; plausible coordinate ranges cannot distinguish WGS84 from GCJ-02. Use GISKnife's separate CLI for reprojection or topology QA if needed. Preserve source and compliance information.
- Pass multiple input files from bottom to top; names default to file stems. Repeat `--layer-name` once per input to rename them. Use `--classify-layer NAME` to choose a layer in a multi-layer project. The selected property needs finite numeric values on drawable features and at least two class breaks (decimal strings from CSV are accepted). `--scheme quantile` selects quantile instead of equal-interval breaks. Omit classification flags for default styling.
- The [GeoLibre Python authoring API](https://github.com/opengeos/GeoLibre/blob/147c52bac1dbaa612a388076a17b62ac4c07f93e/python/src/geolibre/authoring.py) embeds the layers (up to 50 MiB total input), fits the view to their bounds, and saves and re-reads an editable `.geolibre.json`. For data crossing the antimeridian, adjust the saved view if it opens too zoomed out. The project has no online basemap configured. It is not an HTML preview; open it in GeoLibre to view or edit. Share it only when the embedded raw data can be shared.

## Derive terrain from a DEM

```bash
uv run --no-project --python 3.12 --script "$SKILL_DIR/scripts/geolibre_terrain.py" \
  slope dem.tif -o slope.tif
```

- Operations: `slope` (degrees), `aspect` (degrees clockwise from north, `-1` for flat cells), or `hillshade` (315° azimuth, 30° light altitude, intensity 0–32767). Supply a new `.tif` / `.tiff` path for each operation.
- Input: a local single-band DEM GeoTIFF with embedded georeferencing, square north-up pixels, and a suitable projected metre CRS (not WGS84 degrees or Web Mercator). Use at least 5 × 5 cells, at most 16 million cells and 128 MiB. If coverage needs reprojection, confirm the target CRS and resolution before resampling; don't just relabel the raster. Non-metre elevations need an explicit `--z-factor` (e.g. `0.3048` for international feet). Confirm the elevation units if not recorded.
- The [GeoLibre WASI terrain engine](https://github.com/opengeos/geolibre-rust) processes the local raster. The script verifies the result's CRS, grid and NoData mask. NoData must use a finite numeric value in the GeoTIFF; separate or explicit masks and NaN NoData are not supported. Deliver the resulting GeoTIFF separately; the script does not package a raster into the editable map or configure 3D terrain.

For both commands, use fresh output paths and report the file path, summary and any warnings, not the raw coordinates or pixel arrays. An existing destination is never replaced. A map or terrain failure must not be reported as a successful handoff.
