---
name: gisknife-rs
description: >-
  Remote sensing and satellite imagery workflows paired with gisknife:
  Sentinel-2 (including Processing Baseline 04.00 radiometric offset checks),
  Landsat Collection 2, Sentinel-1 SAR, STAC catalog search, Google Earth
  Engine, spectral indices (NDVI, NDWI, MNDWI, NDBI, NBR, EVI), cloud/shadow
  masking, multi-date change detection, and land-cover classification accuracy
  assessment. Use when the user works with satellite imagery, STAC items,
  spectral indices, cloud masks, SAR backscatter, GEE scripts, or land-cover
  change detection.
license: MIT
metadata:
  author: reed-soul
  version: "0.2.0"
  homepage: "https://gis.taoliapp.com"
---

# gisknife-rs — Remote Sensing & Satellite Imagery Workflows

Silent radiometric and grid errors ruin remote sensing results without raising exceptions. Inspect raster metadata first, verify reflectance scaling and offsets, mask clouds before compositing or band math, and align grids before comparing dates.

## Core Guardrails

1. **Inspect Every Raster Before Band Math**:
   Run `gisknife inspect <image.tif>` (requires `uv`) or `gdalinfo -stats <image.tif>`. Record CRS, pixel size, band count/order, data type (`uint16` vs `float32`), NoData value, and value range.
2. **Never Assume Raw DN = Reflectance (Sentinel-2 Baseline >= 04.00 Trap)**:
   - Since January 2022 (`s2:processing_baseline >= 04.00`), ESA added a `+1000` digital-number offset (`BOA_ADD_OFFSET = -1000`) to Sentinel-2 L2A bands so negative reflectances can be stored in `uint16`.
   - Dividing raw Baseline >= 04.00 DN by `10000` without subtracting `1000` inflates every band by `+0.10`, distorting NDVI/NDWI/NBR!
   - Conversely, some STAC providers (e.g., older Earth Search `sentinel-2-l2a` items with `earthsearch:boa_offset_applied=true`) already shifted the pixels — applying `-1000` again shifts reflectance negative!
   - Always run `python3 scripts/s2_offset_check.py <stac_item.json_or_url>` (or inspect `raster:bands` scale/offset and `s2:processing_baseline`) before computing reflectance.
3. **Mask Clouds, Shadows & Cirrus Before Indices or Compositing**:
   - Sentinel-2 L2A: use the `SCL` (Scene Classification Layer) band (mask classes `0` NoData, `1` Saturated, `3` Cloud shadows, `8` Medium cloud, `9` High cloud, `10` Thin cirrus; optionally `11` Snow/ice).
   - Landsat Collection 2 L2: use `QA_PIXEL` bitmask (bits 1 dilated cloud, 2 cirrus, 3 cloud, 4 cloud shadow) and scale surface reflectance with `DN * 0.0000275 - 0.2`.
4. **Align CRS, Pixel Grid & Resolution Before Multi-Band or Multi-Date Math**:
   - Sentinel-2 mixes 10 m (`B02/B03/B04/B08`) and 20 m (`B05/B06/B07/B8A/B11/B12/SCL`) bands — resample explicitly (`bilinear` for continuous reflectance, `nearest` for categorical `SCL`/QA masks!) to a shared target grid.
   - Multi-date change detection (`dNDVI`, `dNBR`) requires identical CRS, extent, resolution, season (to avoid phenology false alarms), and consistent radiometric scaling.
5. **Verify Physical Plausibility After Every Run**:
   - Surface reflectance should mostly fall in `[0, 1]` (or small negative noise near `-0.02`); normalized indices (`NDVI`, `NDWI`, `NBR`) must lie in `[-1, 1]` with `NoData` excluded (`float32`, explicit `nodata = NaN` or `-9999`).
   - Report sensor, collection, acquisition date(s), cloud cover %, CRS, and pixel resolution alongside every output.

## Workflow Routing

| Task | Load Reference |
|---|---|
| STAC search (Earth Search / Planetary Computer), Sentinel-2 & Landsat band tables, spectral index formulas, GEE checklist | [references/optical-and-stac.md](references/optical-and-stac.md) |
| Sentinel-1 SAR (dB vs linear power, speckle), change detection (`dNBR`/`dNDVI`), land-cover classification & accuracy assessment | [references/sar-and-change.md](references/sar-and-change.md) |
| Detecting/counting discrete objects (buildings, trees, solar panels, greenhouses, cars, ships) | Skill `gisknife-detect` |
| Vectorizing masks & running spatial analysis / QA / HTML preview | Skill `gisknife` & `gisknife-analysis` |

## Helper Scripts (Zero-Account Earth Search STAC & Offset Check)

No ESA/Copernicus account or API key is needed to search and download Sentinel-2 L2A scenes via public AWS Earth Search STAC:

```bash
# 1. Search low-cloud Sentinel-2 L2A scenes and auto-check Baseline >= 04.00 reflectance formula
python3 scripts/s2_search.py \
  --bbox 113.85 22.45 114.15 22.65 \
  --start 2025-07-01 --end 2025-10-31 --max-clouds 15 --limit 5

# 2. Download only the needed bands (+ metadata.json with reflectance formula & attribution)
#    Add --bbox with `uv run --with rasterio` to HTTP-Range crop ONLY the study area!
python3 scripts/s2_download.py \
  --item https://earth-search.aws.element84.com/v1/collections/sentinel-2-c1-l2a/items/<item_id> \
  --bands red,nir,green,scl --out ./data/raw/s2_scene

# 3. Standalone reflectance offset check on any STAC item JSON or URL
python3 scripts/s2_offset_check.py https://earth-search.aws.element84.com/v1/collections/sentinel-2-c1-l2a/items/<item_id>
python3 scripts/s2_offset_check.py ./item.json
```

For multi-step research pipelines (e.g., Sentinel-2 download -> cloud mask -> NDVI classification -> class areas -> print map), follow the **Verification-First** discipline in `gisknife-qgis`: propose a short plan first, never overwrite `data/raw/`, save numbered step scripts (`01_...py`, `02_...py`), cross-check class area totals against the study-area polygon, and hand back a factual `work_report.md`.
