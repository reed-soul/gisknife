# GISKnife

<p align="center">
  <a href="https://reed-soul.github.io/gisknife/">
    <img src="./site/assets/social.png" alt="GISKnife — Local Dual-Engine GIS CLI & 6-Skill GeoAI Suite" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/gisknife"><img src="https://img.shields.io/npm/v/gisknife?color=0ea5e9&label=npm" alt="npm version" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-10b981" alt="MIT License" /></a>
  <a href="https://reed-soul.github.io/gisknife/"><img src="https://img.shields.io/badge/live%20demo-interactive%20CRS%20%26%20GeoAI-6366f1" alt="Live Demo" /></a>
  <a href="./EVALS.md"><img src="https://img.shields.io/badge/skills-6%20skills%20%C2%B7%2030%20evals-f59e0b" alt="6 Skills · 30 Evals" /></a>
</p>

[Live Interactive Website](https://reed-soul.github.io/gisknife/) · [Ask Your AI to Install](#just-ask-your-ai-to-install-it) · [Agent Skills Suite](#agent-skills-suite) · [Toolbox](#toolbox) · [Try the Example](#try-it-with-three-rows) · [简体中文](./README.zh-CN.md)

GISKnife is an open-source, **100% local AI-native GIS engine**: a deterministic dual-engine CLI (`Node/TS + Python/uv + DuckDB + WASM`) paired with a **6-skill GIS & GeoAI analyst suite** covering 6,985+ EPSG projections (`UTM`, `NAD83`, `ETRS89`, `BNG`, plus `CGCS2000`/`GCJ-02`/`BD-09`), QGIS 3/4 (Qt6), ordered spatial analysis & PostGIS/DuckDB SQL, zero-account Sentinel-2 STAC remote sensing, GeoAI aerial object detection QA, DEM terrain, SUMO road networks, and cartography.

**Zero cloud uploads. Zero quotas. Works even without QGIS installed.** Commands write real GIS files to local disk and return compact JSON receipts so coding agents never blow their context window.

## Just Ask Your AI to Install It

Don't want to touch the terminal? Copy and paste this into **Claude Code, Antigravity, Codex, Grok Build, or Gemini CLI**:

```text
Install GISKnife (Node.js/npm CLI + Agent Skills, not Python pip):
1. Ensure Node.js 24 LTS (22.12+ minimum) is installed.
2. Run: npx skills add reed-soul/gisknife
3. Run: npm install -g gisknife
4. Run: gisknife doctor and report in plain language which local GIS engines are ready.
```

## Agent Skills Suite

Or install the full 6-skill suite manually (works with **Claude Code, Antigravity, Codex, Grok Build, Gemini CLI, GitHub Copilot**, and any Agent Skills client):

```bash
npx skills add reed-soul/gisknife
# Or install a single skill:
npx skills add reed-soul/gisknife --skill gisknife
npx skills add reed-soul/gisknife --skill gisknife-qgis
```

Claude Code plugin marketplace:

```text
/plugin marketplace add reed-soul/gisknife
/plugin install gisknife@gisknife
```

| Skill | Use it when |
|---|---|
| [`gisknife`](./skills/gisknife/SKILL.md) | **Core CLI engine**: 6,985+ EPSG search/recommend/convert (WGS84, UTM, NAD83, ETRS89, BNG, plus CGCS2000/GCJ-02/BD-09), format convert & QA, DuckDB SQL, HTML preview, GeoLibre maps, DEM terrain, SUMO roadnet |
| [`gisknife-qgis`](./skills/gisknife-qgis/SKILL.md) | **QGIS 3 & 4 (Qt6)**: headless `qgis_process` & `qgis_python.sh` launcher, PyQGIS 3/4 starter template, factual work reports, Qt6/GBK/CGCS2000/basemap troubleshooting paired with `gisknife` |
| [`gisknife-analysis`](./skills/gisknife-analysis/SKILL.md) | **Spatial analysis & SQL**: ordered joins, metric buffers, overlays, site suitability, terrain/hydrology, flood screening, hotspots, DuckDB Spatial & PostGIS index/query checks |
| [`gisknife-rs`](./skills/gisknife-rs/SKILL.md) | **Remote sensing**: zero-account Sentinel-2 Earth Search STAC search & band download scripts (`s2_search.py`/`s2_download.py`/`s2_offset_check.py`), Landsat, SAR, GEE, indices, cloud masks, change detection |
| [`gisknife-detect`](./skills/gisknife-detect/SKILL.md) | **GeoAI object detection**: buildings, trees, solar panels, greenhouses, cars, ships — GSD feasibility gates, 16-bit stretch, overlap tiling, tile-seam dedup & IoU scoring script |
| [`gisknife-carto`](./skills/gisknife-carto/SKILL.md) | **Cartography & visual QA**: choropleth normalization & palettes, QGIS Print Layout (300 DPI), MapLibre/Leaflet, editable GeoLibre maps, `gisknife preview` & `gis.taoliapp.com` handoff |

Each skill includes 5 trap-focused regression prompts in `skills/<name>/evals/evals.json` (30 total). See [EVALS.md](./EVALS.md).

## Toolbox

| What you need to do | CLI commands |
|---|---|
| Look up coordinate systems and reproject points, CSV or GeoJSON | [`crs`](./references/crs.md) |
| Convert GeoJSON, CSV, KML, GPX and other vector formats | [`convert`](./references/convert-qa.md) |
| Inspect layers and check or repair geometries | [`inspect`, `qa`](./references/convert-qa.md#commands) |
| Buffer, measure or overlay features, or query layers with DuckDB Spatial | [`analyze`, `sql`](./references/analyze-sql.md) |
| Get administrative boundaries, OpenStreetMap or Overture data (Beta) | [`fetch`](./references/fetch.md) |
| Preview a layer in HTML or draw an area in a browser | [`preview`, `pick`](./references/hitl-ui.md) |
| Call GIS tools from an MCP client or send a recipe to the web workbench | [`mcp`, `handoff`](./references/hitl-ui.md) |

GeoPackage, Shapefile, GeoParquet, GeoTIFF inspection, Spatial SQL, and DEM `terrain` use [`uv`](https://docs.astral.sh/uv/) to run the Python engine automatically. Editable GeoLibre `map`, DEM `terrain`, and SUMO `roadnet` are included in `gisknife@0.2.1`.

## Try it with three rows

Use **Node.js 24 LTS** (22.12+ minimum). The following example runs the [public npm package](https://www.npmjs.com/package/gisknife) in an empty directory (`EPSG:32610` UTM Zone 10N, San Francisco Bay Area). This example needs neither Python nor an API key.

```bash
cat > survey.csv <<'CSV'
id,x,y
P1,551000,4181000
P2,552000,4182000
P3,,4183000
CSV
npx --yes gisknife crs convert --csv survey.csv --from EPSG:32610 --to WGS84 -o survey-wgs84.csv
npx --yes gisknife convert survey-wgs84.csv -o survey.geojson
npx --yes gisknife preview survey.geojson -o survey.html
```

The first command reports `transformedCount: 2` and `skippedCount: 1`. The incomplete row stays in the CSV with empty output coordinates. `survey.geojson` contains two points in San Francisco (`[-122.4209, 37.7751]`). Open `survey.html` to see the layer. The file embeds the features and loads MapLibre and basemap tiles online.

To use your own CSV, set `--from` to the coordinate system recorded by the data provider. If your columns have names such as `easting` and `northing`, you can select them explicitly with `--x-col easting --y-col northing`. See the [coordinate conversion reference](./references/crs.md) for accepted inputs.

### Check, buffer and export the sample points

Run these in the same directory, using the `survey.geojson` you just created.

```bash
npx --yes gisknife qa survey.geojson
npx --yes gisknife analyze buffer survey.geojson --distance 500 -o buffers.geojson
npx --yes gisknife convert buffers.geojson -o buffers.kml
```

The geometry check reports two valid points. The analysis writes one 500 m buffer around each point, and the export puts both polygons in `buffers.kml`.

## Install for regular use

```bash
npm install -g gisknife
```

Run `gisknife --help` to list the commands. CSV and GeoJSON conversion, coordinate transforms, geometry checks, and HTML preview run in Node. GeoPackage, Shapefile, and Spatial SQL use [`uv`](https://docs.astral.sh/uv/) to run a Python engine. The first call can take time to download dependencies. Check whether the engine is ready with `gisknife doctor`.

If you use Codex, you can also install the Skill. It helps Codex pick the CLI command and report the output file and any warnings. Install the CLI above to process files.

```bash
npx skills add reed-soul/gisknife --agent codex --skill gisknife --global --copy
```

## Try features on the development branch

Release `0.2.1` ships `crs recommend`, `doctor` external GIS probes (`qgis_process`/`gdalinfo`/`ogr2ogr`), `roadnet`, editable GeoLibre `map`, and DEM `terrain`. See the [0.2.1 release notes](docs/release/0.2.1.md) and the [GeoLibre reference](references/geolibre.md). Fetching boundaries or OSM data is Beta and depends on the upstream provider.

From a checkout, use Node.js 22.12+ (Node 24 recommended), `pnpm` and `uv` for Python-backed commands.

```bash
pnpm install --frozen-lockfile
pnpm build
node packages/cli/dist/index.js doctor
```

---

## Workflows

The examples use the installed `gisknife` command. From a built checkout, run them from the repository root and replace `gisknife` with `node packages/cli/dist/index.js`.

### Work with existing files

The layer examples use your own WGS84 polygon file `parcels.geojson` with a `name` property.

```bash
# Convert EPSG:4547 coordinates or CSV to WGS84
gisknife crs convert "500000,2500000" --from EPSG:4547 --to WGS84
gisknife crs convert --csv survey_4547.csv -o survey_wgs84.csv --from EPSG:4547 --to WGS84

# Convert a local layer, check its geometry, and preview the result
gisknife convert ./parcels.geojson -o ./parcels.gpkg
gisknife qa ./parcels.geojson --fix -o ./parcels_clean.geojson
gisknife sql "SELECT name, ST_Area_Spheroid(geom) AS area_m2, geom FROM ST_Read('./parcels_clean.geojson')" -o ./areas.geojson
gisknife preview ./parcels_clean.geojson -o ./parcels_preview.html --open
```

### Fetch online data (Beta)

These examples need internet access. Public endpoints may time out or return incomplete coverage, including street boundaries. See the [fetching reference](references/fetch.md) for provider selection and what to check before using a result.

```bash
# Disambiguate and fetch US boundaries (Census TIGER -> GeoPackage)
gisknife fetch boundary "Washington"                      # Prompts State vs D.C.
gisknife fetch boundary "Washington, D.C." -o ./dc.geojson
gisknife convert ./dc.geojson -o ./dc.gpkg

# Fetch China city and street boundaries
gisknife fetch boundary "佛山" --subdivisions --to-wgs84 -o ./foshan.geojson
gisknife fetch boundary "深圳南山区" --level street -o ./nanshan_streets.geojson

# Extract Palo Alto OSM data or Silicon Valley Overture roads
gisknife fetch osm --bbox "-122.18,37.41,-122.14,37.44" --layers roads,buildings -o ./palo_alto.geojson
gisknife fetch osm --place "Silicon Valley" --layers roads --source overture -o ./sv_roads.parquet

# Export an OSM road network to SUMO plain XML
gisknife roadnet fetch --bbox "-122.18,37.41,-122.14,37.44" -o ./palo.roadnet.json --plain-dir ./palo_sumo
gisknife roadnet validate ./palo.roadnet.json
```

---

## Architecture & Packages

- [`docs/architecture/ARCHITECTURE.md`](./docs/architecture/ARCHITECTURE.md) ([中文版](./docs/architecture/ARCHITECTURE.zh-CN.md)) — Full dual-engine design & diagrams
- [`docs/architecture/PROTOCOLS.md`](./docs/architecture/PROTOCOLS.md) — Skill, CLI, Ephemeral Picker, MCP Apps, A2UI 1.0 + AG-UI + Vercel UI SDK, WebMCP
- [`docs/architecture/DATA_SOURCES_AND_COMPLIANCE.md`](./docs/architecture/DATA_SOURCES_AND_COMPLIANCE.md) — Multi-source routing, remote static index spec, China mapping compliance
- [`docs/architecture/ROADMAP.md`](./docs/architecture/ROADMAP.md) — Roadmap & `gis.taoliapp.com` workbench synergy

| Package | Purpose |
|---|---|
| [`@gisknife/core`](./packages/core) | Pure TS GIS core (CRS, sniffer, fetchers, format fast-path, QA, Turf ops, HTML preview) |
| [`@gisknife/roadnet`](./packages/roadnet) | Road network domain engine (`roadnet-core` WASM), OSM signal/turn-restriction parser, SUMO plain XML & GIS pipeline |
| [`@gisknife/picker`](./packages/picker) | Ephemeral localhost HITL BBox/Polygon/File picker |
| [`@gisknife/mcp-apps`](./packages/mcp-apps) | MCP Apps (`io.modelcontextprotocol/ui`) `ui://` interactive widgets |
| [`@gisknife/a2ui-catalog`](./packages/a2ui-catalog) | A2UI 1.0 GIS Component Catalog + AG-UI event bridge + `@ui-sdk/core` contracts |
| [`@gisknife/webmcp-bridge`](./packages/webmcp-bridge) | `document.modelContext` WebMCP tools + `gis.taoliapp.com/#wf=` handoff |
| [`@gisknife/mcp`](./packages/mcp) | Stdio MCP server combining tools + `ui://` resources |
| [`gisknife`](./packages/cli) | Unified CLI (`gisknife` / `gk`) + Python `uvx` RPC bridge |
| [`gisknife-engine`](./python/gisknife-engine) | Python 3.12 DuckDB Spatial + `httpfs` + GeoPandas/Pyogrio + Shapely + optional Rasterio |

---

## Compliance Notice

`gisknife` intentionally bundles **zero** un-audited China national or administrative boundary vector files. All boundary fetches preserve source, CRS, and compliance metadata. For official publication or public display of China maps, always use standard maps from the Ministry of Natural Resources (自然资源部标准地图服务).

## License & Acknowledgements

[MIT](./LICENSE) © 2026 reed-soul. See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for third-party acknowledgements.
