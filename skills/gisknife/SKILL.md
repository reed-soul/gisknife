---
name: gisknife
description: >-
  Core AI-native GIS execution engine via the gisknife CLI: rewrite and
  recommend coordinates (WGS84, EPSG, UTM, CGCS2000 4547/4526, GCJ-02, BD-09),
  convert and QA vector/raster formats, run DuckDB Spatial SQL and local
  analysis, preview HTML maps, build editable GeoLibre maps, derive DEM
  slope/aspect/hillshade, and detect external GIS runtimes (QGIS/GDAL). Use
  when the user has or wants a local spatial file or coordinate transform. Do
  not use for general Q&A or web search, and do not promise online boundary,
  OSM, or road-network downloads unless explicitly asked.
license: MIT
metadata:
  author: reed-soul
  version: "0.2.1"
  homepage: "https://gis.taoliapp.com"
---

# gisknife — AI-Native GIS Swiss Army Knife (Core Execution Skill)

This Skill is policy: when to stop, which `gisknife` command to run, how to verify results, and when to hand off to sibling specialist skills. It is not a runtime. Do not execute Python from this Skill directory, and do not register MCP just to convert or map a local file.

**Online data fetching and road networks are Beta CLI commands.** Load those references only when the user asked for them. Availability is not implied by installing this Skill.

## Install Contract (Read Before Running Anything)

| What is installed | What the agent may do | What it must not do |
|---|---|---|
| Skill only (`npx skills add`) | Read this file and matching `references/*.md`. Report that `gisknife` is required for file execution. | Convert, QA, preview, map, terrain, fetch, or claim a GIS file was written. |
| Skill + `gisknife` / `gk` on `PATH` | Local CRS search/recommend/convert, light formats, vector inspection, QA, analysis, and HTML preview. Return the compact JSON summary. | Invent success when the command is missing, exits nonzero, or leaves the output path untouched. |
| Skill + CLI + `uv` on `PATH` | Heavy formats (SHP/GPKG/GeoParquet/FGB/DXF), GeoTIFF inspect, DuckDB Spatial SQL, Overture, GeoLibre `map`, and DEM `terrain`. | Run map/terrain/heavy ops if `uv` is missing. Light TS commands may still work. |
| `gisknife doctor` shows `externalTools.qgisProcess` / `gdalinfo` | Combine `gisknife` prep/QA with `qgis_process` or GDAL via sibling skills (`gisknife-qgis`, `gisknife-analysis`, `gisknife-rs`, `gisknife-detect`, `gisknife-carto`). | Assume QGIS or GDAL is installed without checking `gisknife doctor`. |

If `gisknife` is not on `PATH`, say so and stop. Do not install Node, the CLI, or `uv` unless the user asked. Do not treat a previous file on disk as the result of a failed run.

Check `gisknife --help` and `gisknife --version` for supported commands. `crs recommend`, `doctor` external GIS probes (`qgis_process`/`gdalinfo`/`ogr2ogr`), `roadnet`, `map`, and `terrain` ship in `0.2.1` (or a source build of `master`).

## Mandatory Spatial Guardrails

1. **Compact-Envelope Rule (Never Blow Context Window)**:
   Use file outputs and return the compact JSON summary (`outputPath`, `crs`, `featureCount`, `bbox`, `geometryTypes`, `sampleProperties`, `warnings`). **Never** pass `--stdout` on multi-feature files or dump raw GeoJSON/CSV into chat.
2. **Inspect First, Project Before Measuring or Buffering**:
   Inspect every input (`gisknife inspect`) before processing. Run `gisknife crs recommend --file <path> --check <crs>` (or pass `"lon,lat"`) to pick a metric CRS and block measuring in `EPSG:4326`, `EPSG:4490`, `GCJ02`, `BD09`, or `EPSG:3857`. Use `gisknife analyze` for unit-safe work; in `gisknife sql`, choose geodesic math (`ST_Area_Spheroid`) or an explicit metric projection yourself (`--result-crs` only labels coordinates).
3. **CGCS2000 & China CRS Sniffing (`EPSG:4547` vs `4526`, Axis Swap, GCJ-02)**:
   Always inspect `warnings` from `gisknife crs convert`. If an input declares `EPSG:4547` (no zone prefix, ~500,000 Easting) but contains 8-digit Easting (`385xxxxx` -> `EPSG:4526`), or swaps surveying X=North / Y=East, **stop and confirm** with the user (pass `--auto-fix` only when explicitly confirmed). Always state whether outputs are `WGS84`/`CGCS2000` or `GCJ02`/`BD09`.
4. **Disambiguate Before Downloading**:
   When a place name is ambiguous (e.g. `"Washington"` -> State vs D.C.) or informal (e.g. `"Silicon Valley"`), present returned candidates or launch `gisknife pick` (HITL map picker) before downloading.
5. **Visual QA, Attribution & Compliance**:
   Verify feature counts and geometry validity (`gisknife qa`) after transformations — a zero-exit run is not proof of correctness. Recommend `gisknife preview <file>` for client-facing deliverables, record dataset source, download date, license (ODbL, CDLA, CC BY, etc.), `crs`, and `compliance_note` metadata (never claim un-audited web sources are official national surveying maps).

## Progressive Disclosure Routing Table

Load ONLY the reference file needed for the current task:

| User Intent / Domain | Entry Point | Load Reference |
|---|---|---|
| Coordinate string / CSV batch rewrite / EPSG search / `crs recommend` / `4547`↔`84` / GCJ-02 | `gisknife crs` | [references/crs.md](references/crs.md) |
| Format convert (SHP/GPKG/Parquet/KML/DXF) / inspect / topology QA & fix | `gisknife convert`, `inspect`, `qa` | [references/convert-qa.md](references/convert-qa.md) |
| Buffer, clip, union, dissolve, Spatial SQL (DuckDB), raster metadata | `gisknife analyze`, `sql`, `inspect` | [references/analyze-sql.md](references/analyze-sql.md) |
| HTML visual QA preview of a local layer | `gisknife preview` | [references/hitl-ui.md](references/hitl-ui.md) |
| Editable GeoLibre map from local GeoJSON; slope, aspect, or hillshade from DEM GeoTIFF | `gisknife map` or `gisknife terrain` (needs `uv`) | [references/geolibre.md](references/geolibre.md) |
| Interactive map box pick, local file drop, MCP Apps, A2UI, WebMCP handoff | `gisknife pick`, `mcp` | [references/hitl-ui.md](references/hitl-ui.md) |
| Online boundaries / OSM / Overture (Beta; only if the user asked) | `gisknife fetch` | [references/fetch.md](references/fetch.md) |
| Drivable road networks / SUMO (Beta; only if the user asked) | `gisknife roadnet` | [references/roadnet.md](references/roadnet.md) |
| End-to-end recipes & `gis.taoliapp.com` workbench handoff (`#wf=`) | Multi-step pipelines | [references/recipes.md](references/recipes.md) |

## Sibling Specialist Skills (GISKnife Suite)

When the task extends beyond core CLI commands, pair with the matching sibling skill:

| Specialist Domain | Sibling Skill |
|---|---|
| QGIS 3/4, PyQGIS, `qgis_process`, `.qgz` projects, desktop troubleshooting | `gisknife-qgis` |
| Multi-step spatial analysis (suitability, hydrology, hotspots, networks) & PostGIS/DuckDB SQL | `gisknife-analysis` |
| Remote sensing (Sentinel-2 Baseline 04.00, Landsat, SAR, STAC, GEE, NDVI, change detection) | `gisknife-rs` |
| GeoAI object detection & feature extraction (buildings, trees, solar panels, greenhouses, cars, ships) | `gisknife-detect` |
| Cartography, symbology, QGIS Print Layout, MapLibre/Leaflet/GeoLibre map QA | `gisknife-carto` |

## Quick Triage Commands

```bash
# 1. Verify TS core, Python engine, GeoLibre scripts, uv, and external GIS tools (QGIS/GDAL)
gisknife doctor

# 2. Recommend metric CRS & check measurement safety before buffering/measuring
gisknife crs recommend "114.05,22.54" --check EPSG:4326
gisknife crs recommend --file ./parcels.geojson --check EPSG:4326

# 3. Convert a single point or batch CSV (EPSG:4547 -> WGS84)
gisknife crs convert "500000,2500000" --from EPSG:4547 --to WGS84
gisknife crs convert --csv input.csv -o output_wgs84.csv --from EPSG:4547 --to WGS84

# 4. Convert, QA, and visually verify a local layer
gisknife convert ./parcels.geojson -o ./parcels.gpkg
gisknife qa ./parcels.geojson --fix -o ./parcels_clean.geojson
gisknife preview ./parcels_clean.geojson -o ./parcels_preview.html

# 5. Editable map or DEM derivatives (requires uv)
gisknife map ./parcels_clean.geojson -o ./parcels.geolibre.json --title 'Parcels'
gisknife terrain slope ./dem.tif -o ./slope.tif
```

## Runtime Invocation Fallback

For unreleased CLI changes, use `node packages/cli/dist/index.js` from a built checkout or the verified candidate tarballs. Do not fetch an unverified package by name. The Skill installer does not install Node, the CLI, or `uv`. Without the CLI, no GIS file operations. Without `uv`, light CLI operations still work; GeoLibre map/terrain and the CLI's Python operations do not. CLI HTML map previews embed the data but load MapLibre and tiles over the network. See `references/hitl-ui.md` for workbench handoff.
