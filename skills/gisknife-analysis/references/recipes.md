# Ordered Spatial Analysis Recipes

Every recipe assumes inputs were already inspected, reprojected to a single metric CRS (via `gisknife crs recommend`), and repaired (`gisknife qa --fix`).

## 1. Spatial Joins & Point-in-Polygon Counts
- **Trap**: Many-to-many overlaps duplicate rows and inflate sums (`SUM(population)` doubles when a point sits on a shared boundary).
- **Order**:
  1. Check unique IDs on left and right layers.
  2. Decide join cardinality (`one-to-one` vs `one-to-many`) and spatial predicate (`intersects` vs `within` vs `largest overlap`).
  3. Run `gisknife analyze spatial-join` or DuckDB `ST_Intersects` / `GROUP BY`.
  4. **Check**: Left row count matches expected cardinality; total counted points <= original point count (investigate duplicates if higher).

## 2. Buffers & Distances
- **Trap**: Buffering in degrees (`EPSG:4326`) produces stretched ovals; buffering in `EPSG:3857` overstates distance by `1/cos(lat)` (e.g., ~1.3x at 40°N).
- **Order**:
  1. Verify metric CRS (`gisknife crs recommend --check <crs>`).
  2. Decide whether overlapping buffers should be dissolved (`--dissolve` for total service coverage area; undissolved for per-facility overlap counts).
  3. **Check**: Measure area of one dissolved point buffer and verify it is close to `pi * r^2`.

## 3. Overlay Order (Clip, Intersect, Difference, Union, Dissolve)
- **Order**: `qa --fix` all inputs -> ensure identical metric CRS -> run overlay -> drop sliver polygons if needed (document minimum area threshold!) -> `qa` output.
- **Check**: For `clip` / `intersect`, total output area must be `<=` the smaller input's total area.

## 4. Multi-Criteria Site Suitability
- **Order**:
  1. Separate **hard constraints** (boolean exclusion masks: protected areas, water, steep slopes > 25°) from **weighted criteria** (distance to roads, slope, land value).
  2. Normalize every continuous criterion to a shared scale (e.g., `0–100`) and record exact break/normalization formulas.
  3. Verify criterion weights sum to `1.0` (or `100%`).
  4. Combine weighted layers, then apply hard exclusion mask.
  5. **Sensitivity check**: Perturb top weight by ±10% and verify whether top candidate sites remain stable.
  6. Deliver ranked candidate polygons + `gisknife preview` HTML map + weight table.

## 5. Terrain & Hydrology (DEM)
- **Critical trap**: Running slope/aspect on an unprojected `EPSG:4326` DEM mixes horizontal degrees with vertical meters (giving ~89° cliffs everywhere!). Always reproject the DEM to a metric CRS first (bilinear resampling for continuous elevation — never nearest-neighbor!).
- **Terrain derivatives**: Use `gisknife terrain slope|aspect|hillshade <dem_metric.tif> -o <out.tif>` (requires `uv`).
- **Hydrology order** (via WhiteboxTools, GRASS, or `qgis_process` SAGA/GRASS):
  1. Reproject DEM to metric CRS (bilinear) & verify vertical units (meters vs feet) and NoData.
  2. Fill depressions / breach sinks (`wbt:breachdepressionsleastcost` or `grass:r.fill.dir`).
  3. Compute flow direction (D8) and flow accumulation.
  4. Choose stream initiation threshold (document cell count / contributing area in km²) and cross-check extracted streams against known rivers/OSM waterways.
  5. Snap pour points to high-accumulation stream cells before delineating watersheds (unsnapped pour points produce tiny 1-cell catchments!).

## 6. Flood Susceptibility vs Flood Modeling
- Never call a DEM + river-buffer map a "100-year flood extent" unless a calibrated hydrodynamic model (HEC-RAS, LISFLOOD, MIKE) was run.
- Honest GIS proxy: **Height Above Nearest Drainage (HAND)** or **low-elevation + low-slope + proximity-to-waterways** susceptibility index, explicitly labeled as a screening proxy.

## 7. Zonal Statistics & Hotspots / Clustering
- **Zonal stats**: Verify polygon CRS matches raster CRS, check NoData fraction per zone (flag zones with >20% NoData), and watch small polygons smaller than one raster pixel (use all-touched or resample note).
- **Hotspots / DBSCAN**: Always run distance-based clustering (`eps` in meters) in a metric projected CRS; for polygon choropleths/hotspots, normalize counts by area or population (`rate per km²` or `per 10k residents`) so maps do not just mirror polygon size.

## 8. Network Accessibility & Isochrones
- Clarify straight-line (Euclidean) vs road-network distance/time.
- For road-network extraction and drivable SUMO routing topology, see `gisknife roadnet` (`references/roadnet.md`); for service areas in QGIS, verify road speed/oneway attributes and network connectivity before running `native:serviceareafromlayer`.
