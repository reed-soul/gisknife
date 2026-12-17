---
name: gisknife-analysis
description: >-
  Ordered vector, raster, and spatial SQL analysis workflows combining the
  gisknife CLI (analyze, sql, terrain, crs recommend, qa) with DuckDB Spatial,
  PostGIS, GDAL, GeoPandas, and QGIS Processing. Covers spatial joins, nearest
  neighbor, metric buffers, overlay order, multi-criteria site suitability,
  DEM terrain and hydrology (fill sinks, flow accumulation, watershed), flood
  susceptibility, zonal statistics, hotspots/DBSCAN clustering, network
  accessibility, and PostGIS/DuckDB query checks. Use when the user asks to
  run spatial analysis, write spatial SQL, delineate watersheds, build a site
  suitability or flood map, or diagnose wrong area/distance/overlay results.
license: MIT
metadata:
  author: reed-soul
  version: "0.2.0"
  homepage: "https://gis.taoliapp.com"
---

# gisknife-analysis — Ordered Spatial Analysis & Spatial SQL

Most GIS analysis failures come from skipping a step or running steps out of order, not from picking the wrong function. Every workflow below is ordered; verify counts, units, and extents after every step. **A run without errors is not a correct run.**

## Tool Routing Priority

1. **Deterministic local CLI first (`gisknife`)**:
   - Inspect & validate: `gisknife inspect`, `gisknife qa --fix`
   - Metric CRS selection & safety check: `gisknife crs recommend --file <path> --check <crs>`
   - Standard vector ops: `gisknife analyze` (`buffer`, `clip`, `intersect`, `union`, `difference`, `dissolve`, `measure`, `spatial-join`, `grid-hex`, `grid-square`)
   - Local Spatial SQL & GeoParquet: `gisknife sql` (DuckDB Spatial)
   - DEM slope / aspect / hillshade: `gisknife terrain`
   - Road-network topology / SUMO export: `gisknife roadnet`
2. **Escalate cleanly when needed**:
   - Hydrology (fill sinks, flow accumulation, watershed), viewshed, service-area isochrones -> `qgis_process` (see `gisknife-qgis`), GDAL, or WhiteboxTools/GRASS.
   - Multi-million-row database tables or concurrent spatial queries -> PostGIS (see [references/spatial-sql.md](references/spatial-sql.md)).

## Mandatory Pre-Flight Sequence (Never Skip)

1. **Inspect every input**: geometry type, feature count, CRS, extent, attributes; for rasters also pixel size, data type, NoData, min/max (`gisknife inspect` or `gdalinfo -stats`).
2. **Frame ambiguities explicitly**: state or ask which boundary definition, year, distance mode (straight-line vs road network), units, and DEM source apply. If data cannot honestly answer the question (e.g., no hydraulic depth model for "100-year flood"), say so and offer the honest proxy ("low-lying areas near rivers").
3. **Pick one metric projected CRS**: run `gisknife crs recommend --file <layer> --check <crs>`. Never buffer, measure, or compute DEM slope/aspect in `EPSG:4326`, `EPSG:4490`, `GCJ02`, or `EPSG:3857`.
4. **Repair geometries before any overlay**: run `gisknife qa <layer> --fix` (or `native:fixgeometries` / `ST_MakeValid`) before `clip`, `intersect`, `union`, or `dissolve`.
5. **Check after each step**: verify non-zero output count, sensible extent, expected total area/sum cross-checked another way, and no silent attribute loss or duplication.

## Workflow Routing

| Task | Load Reference |
|---|---|
| Joins, nearest neighbor, buffers, overlay order, multi-criteria site suitability, terrain & hydrology, flood susceptibility, zonal stats, hotspots/DBSCAN, accessibility | [references/recipes.md](references/recipes.md) |
| DuckDB Spatial (`gisknife sql`), PostGIS spatial indexes (GiST), `ST_Area_Spheroid` vs projected `ST_Area`, `ST_DWithin`, GeoParquet predicate pushdown | [references/spatial-sql.md](references/spatial-sql.md) |

## Quick Verified Pipeline Example

```bash
# 1. Inspect & check measurement CRS
gisknife inspect ./sites.geojson
gisknife crs recommend --file ./sites.geojson --check EPSG:4326

# 2. Repair geometries before overlay
gisknife qa ./parcels.geojson --fix -o ./parcels_clean.geojson

# 3. Unit-safe metric buffer (500 m) + clip
gisknife analyze buffer ./sites.geojson --distance 500 -o ./sites_500m.geojson
gisknife analyze clip ./parcels_clean.geojson --mask ./sites_500m.geojson -o ./affected_parcels.geojson

# 4. Cross-check area & counts via DuckDB Spatial SQL, then visually QA
gisknife sql "SELECT COUNT(*) AS n, ROUND(SUM(ST_Area_Spheroid(geom)), 1) AS total_m2 FROM ST_Read('./affected_parcels.geojson')"
gisknife preview ./affected_parcels.geojson -o ./affected_preview.html
```
