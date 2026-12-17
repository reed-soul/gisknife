---
name: gisknife-detect
description: >-
  GeoAI object detection, segmentation, and feature extraction from aerial,
  drone (DOM), and satellite imagery paired with gisknife QA and preview:
  buildings, trees, solar panels, agricultural greenhouses, vehicles, ships,
  and land parcels. Covers ground sampling distance (GSD) feasibility gates,
  16-bit to 8-bit preparation, overlap tiling, open GeoAI model selection
  (samgeo, geoai, YOLO, TorchGeo), tile-seam deduplication and geometry
  cleanup, IoU precision/recall/F1 scoring, and GeoPackage delivery. Use when
  the user wants to detect, segment, extract, or count features in imagery or
  fix jagged/duplicated detections.
license: MIT
metadata:
  author: reed-soul
  version: "0.2.0"
  homepage: "https://gis.taoliapp.com"
---

# gisknife-detect — GeoAI Object Detection & Feature Extraction

A detection run is **not** done when a model returns masks. It is done when polygons are cleaned in a metric CRS, tile-seam duplicates are removed, geometries pass `gisknife qa`, results are spot-checked with `gisknife preview`, and accuracy is scored on a hand-labeled sample.

## Ordered 9-Step Pipeline (Stop Immediately If a Gate Fails)

1. **Define Target & Deliverable**: Specify target class(es), study area, imagery date, and output type (counts, polygons/footprints, boxes, or centroids in `.gpkg`).
2. **Inspect the Imagery**: Run `gisknife inspect <image.tif>` (requires `uv`) or `gdalinfo -stats <image.tif>`. Verify CRS, pixel size (GSD in meters), band count/order, data type, NoData, and extent.
3. **GSD Feasibility Gate (Critical)**: An object needs **>= 3–5 pixels** across its shortest dimension to be detected and **>= 10 pixels** for clean footprints. If the imagery is too coarse (e.g., 10 m Sentinel-2 for cars or small houses), **stop and inform the user**. Never upsample imagery to fake resolution.
4. **Prepare Imagery Safely**: Keep native CRS and pixel grid; order bands as RGB; convert 16-bit imagery to 8-bit via percentile stretch (e.g., 2%–98%, not blind divide); drop alpha channels; visually check one tile.
5. **Tile with Overlap**: Match model tile size (`512` or `1024` px) with overlap at least equal to the largest expected object width (typically **10%–25%**). Verify tile grid covers 100% of the study area.
6. **Run on a Small Test Patch First**: Pick an open GeoAI model (see [references/models-and-tiling.md](references/models-and-tiling.md)), test on a ~500 m × 500 m extract, and visually verify alignment before running the whole orthophoto.
7. **Clean & Deduplicate Detections**: Project to a metric CRS (`gisknife crs recommend`), fix invalid geometries (`gisknife qa --fix`), filter slivers below minimum realistic area, merge/NMS tile-seam duplicates, and simplify/regularize building outlines (see [references/cleaning-and-validation.md](references/cleaning-and-validation.md)).
8. **Spot-Check & Score**: Visually inspect 20–50 random detections (`gisknife preview`), and compute **Precision, Recall, and F1 at IoU >= 0.5** against a hand-labeled validation sample (`python3 scripts/score_and_clean.py score ...`).
9. **Deliver Clean GeoPackage**: Export via `gisknife convert` to `.gpkg` with `area_m2`, `confidence`, `imagery_date`, and `model` attributes, plus total count, validation scores, and reproducible code.

## Ground Sampling Distance (GSD) Feasibility Table

| Target Feature | Typical Size | Required GSD | Suitable Imagery |
|---|---|---|---|
| Vehicles (cars) | ~4.5 × 1.8 m | <= 0.3 m | Drone orthophoto (DOM), high-res aerial |
| Rooftop solar panels | ~1 × 1.7 m / module | <= 0.3 m (0.5 m for large arrays) | Drone DOM, aerial |
| Trees (individual crowns) | 3–15 m | <= 0.5 m | Drone DOM, aerial, VHR satellite |
| Buildings (houses / urban) | 8–20 m | <= 0.5 m (1 m for large halls) | Aerial, drone, VHR satellite (WorldView / Jilin-1 / GF-2) |
| Agricultural greenhouses (大棚) | 6–15 m × 30–80 m | <= 1–2 m | Sub-meter/2 m satellite (GF-1/GF-2/Planet), drone |
| Ships | 10–300 m | 1–3 m (10 m S2/S1 for large vessels only) | VHR satellite; Sentinel-2/1 for large ships |
| Cropland / water bodies / forest stands | > 100 m | 10 m | Sentinel-2, Landsat (30 m) |

## Compliance & Method Guardrails

- **Never scrape consumer web basemap tiles** (Google, Bing, Amap/Gaode, Baidu) for automated detection — violates terms of service, lacks radiometric/date metadata, and (for China maps) introduces non-linear `GCJ-02`/`BD-09` offsets.
- **Do not rely on general Vision-Language Models (VLMs) for dense object counting** on large tiles — VLMs hallucinate counts; use proper detection/segmentation models (`samgeo`, `geoai`, YOLO, TorchGeo) and verify against ground truth.

## Workflow Routing

| Task | Load Reference |
|---|---|
| Open model selection (`samgeo`, `geoai`, YOLO, TorchGeo), licenses, 16-bit stretch, overlap tiling | [references/models-and-tiling.md](references/models-and-tiling.md) |
| Tile-seam deduplication, building footprint regularization, minimum area thresholds, IoU scoring | [references/cleaning-and-validation.md](references/cleaning-and-validation.md) |
| Raster metadata, Sentinel-2/Landsat preprocessing | Skill `gisknife-rs` |
| Topology repair, GeoPackage conversion, HTML visual QA preview | Skill `gisknife` |
