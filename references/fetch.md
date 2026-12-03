# Online Data Fetching (Beta): Boundaries, OSM, Overture

`gisknife fetch` routes queries across public zero-key APIs, optional BYOK regional APIs, and configurable remote static indexes, writes GeoJSON/GeoParquet to disk, and returns a compact summary envelope.

Online fetching is best-effort: provider outages, rate limits, and geographic gaps can prevent a result. A successful download does not prove coverage or grant reuse or redistribution rights. If an upstream provider fails, check the command result before using the output path, or process a local dataset instead.

## 1. Administrative Boundaries (`gisknife fetch boundary`)

### Disambiguation Behavior
- Ambiguous queries like `"Washington"` or `"美国华盛顿"` return `"status": "disambiguation_required"` with candidate choices:
  1. `Washington State, USA` (US Census State FIPS `53`)
  2. `Washington, D.C., USA` (District of Columbia FIPS `11`)
- Present candidates to the user before proceeding, or pass `"Washington, D.C."` / `"Washington State"` / `--pick-first`.
- For street queries, bare `南山区` needs a city: Shenzhen (`440305`) and Hegang (`230404`) share the name. Only the former has a pinned snapshot.

### Routing Matrix
| Target Region / Level | Primary Source | Fallback Chain | Default CRS & Notes |
|---|---|---|---|
| **US States / DC / Counties** | US Census TIGERweb REST | geoBoundaries → Nominatim | `WGS84` (`EPSG:4326`), zero-key |
| **China Province / City / District** (e.g. `佛山`, `深圳南山区`) | Aliyun DataV GeoAtlas v3 | Optional index; a failed district/children match does not fall back to its parent | CLI requests WGS84 by default; `--no-to-wgs84` keeps DataV's native coordinates |
| **China Subdistrict / Street (`--level street`)** | Configured index if present; otherwise the pinned Overture snapshot where covered | Overpass by child code, then by district polygon if needed; Amap if actual child polygons exist | The snapshot covers Shenzhen Nanshan (`440305`) only. Other supported districts remain best-effort. |
| **Global ADM0–ADM4** | geoBoundaries with `--iso3` | Nominatim administrative polygons | `WGS84`; ambiguous polygon results are not silently reduced to the first hit |

### Examples

```bash
# US Washington D.C.
gisknife fetch boundary "Washington, D.C." -o ./dc.geojson

# China Foshan (with sub-districts & GCJ02 -> WGS84 de-offset)
gisknife fetch boundary "佛山" --subdivisions --to-wgs84 -o ./foshan_districts.geojson

# Shenzhen Nanshan: verified street roster, automatic source selection
gisknife fetch boundary "深圳南山区" --level street -o ./nanshan_streets.geojson

# Require the pinned snapshot; never call DataV, Overpass or Amap
gisknife fetch boundary 440305 --level street --source overture --no-cache -o ./nanshan_snapshot.geojson
```

**What “verified” means here.** Nanshan Civil Affairs [lists eight streets](https://www.szns.gov.cn/nsqmzj/gkmlpt/content/12/12954/mpost_12954976.html). Their names match the eight OSM `subarea` relations of [district relation 5664195, revision 53](https://api.openstreetmap.org/api/0.6/relation/5664195/53.json). Geometry comes from the [Overture 2026-11-18.0 GeoParquet release](https://stac.overturemaps.org/2026-11-18.0/divisions/division_area/00006/00006.json), not from the government. The Node client reads byte ranges of one object (AWS, then Azure if needed); no API key, Python, or prewarmed cache is required. The GeoJSON and receipt include `source`, dataset version, source URL, WGS84 CRS and ODbL attribution. Individual features retain the upstream OSM relation revision.

Other supported districts still use the configured index or live providers; their completeness is not certified. An explicitly selected source does not switch to another provider. A missing, duplicate or mismatched Nanshan street is not a successful delivery. If there is no verified result, the CLI exits nonzero and leaves the output path alone. To repeat the cold-cache diagnostic after a source build: `node scripts/verify-street-snapshot.mjs` (uses real cloud data, blocks live GIS services and retains the evidence).

## 2. OSM & Overture Extraction (`gisknife fetch osm`)

Never blind-query Overpass for giant metro areas. `gisknife` evaluates area size first:
- **Area ≤ 600 km² (or `--source overpass`)**: Uses multi-mirror Overpass pool (`overpass-api.de`, `kumi.systems`, `maps.mail.ru`) with exponential backoff + `osmStitcher` ring chaining.
- **Large Area (> 600 km²) or `--source overture`**: Routes to Python `uvx` DuckDB `httpfs` to query **Overture Maps S3 GeoParquet** with BBox pushdown (if `uv` is available), or advises narrowing BBox via `gisknife pick`.
- **Informal Regions** (e.g. `"Silicon Valley"` / `"美国硅谷"`): Uses an approximate core bounding box, not an administrative polygon. Offer `gisknife pick` for a user-defined area.

Overpass writes GeoJSON. Overture requires `uv` and writes GeoParquet or GeoJSON, with its release in `source`. The 50,000-feature per-layer ceiling is a failure, not a silently truncated success. The request box selects matching features, not a geometric clip. Public providers can return HTTP errors or time out; use a new output path and inspect the command status before delivering any file.

### Examples

```bash
# Small/medium BBox in Palo Alto / Silicon Valley
gisknife fetch osm --bbox "-122.18,37.41,-122.14,37.44" --layers roads,buildings -o ./palo_alto.geojson

# Named informal region (auto-routes large area to Overture S3 or warns)
gisknife fetch osm --place "Silicon Valley" --layers roads --source overture -o ./sv_roads.geojson

# Interactive map selection when area is unclear
gisknife fetch osm --pick --layers roads,pois -o ./custom_osm.geojson
```

## 3. Optional Environment Variables (BYOK & Custom Indexes)

- `GISKNIFE_INDEX_URL`: URL of the configured manifest with GeoJSON shard templates. Set only a trusted index with known coverage, CRS and redistribution terms.
- `TIANDITU_TOKEN`: Optional Tianditu API key (compliant China authoritative coordinates).
- `AMAP_KEY`: Optional Amap Web Service key.
- `GISKNIFE_CACHE_DIR`: Overrides `~/.cache/gisknife`. Pass `--no-cache` to bypass disk cache.

`--source index` uses **only** your configured `china_adm4_geojson` shard. Declare schema `version: 1`, the actual `crs` and `license`; add `datasetVersion` to carry its revision and attribution into the file. Identify street polygons by 9-digit child `adcode` (or the 12-digit form ending in `000`), or give `parentAdcode`, `level: "street"`, and a unique `name`. A district polygon or a shard for another parent is not a substitute. Cache entries are scoped to the configured manifest URL; misses are not cached.

## Compliance Rule

`gisknife` intentionally bundles **zero** un-audited China national/administrative boundary vector files. Boundary result envelopes include `source`, `crs`, and `complianceNote`; preserve them alongside delivered files. Engineering extraction does not grant permission for public map publication.
