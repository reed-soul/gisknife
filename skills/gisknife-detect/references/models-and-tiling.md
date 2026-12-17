# GeoAI Models, Imagery Prep & Overlap Tiling Reference

## 1. Open GeoAI Model Selection

| Package / Model | Best For | License Note | Practical Guidance |
|---|---|---|---|
| **`samgeo`** (`segment-geospatial` + SAM / LangSAM) | Zero-shot text/box/point segmentation (trees, buildings, solar panels, pools) | MIT (check checkpoint weights license) | Great for quick extraction without training data; tune `box_threshold` / `text_threshold` on a small crop first. |
| **`geoai` (`geoai-py`)** | End-to-end GeoTIFF tiling, pretrained building/solar/water models, vector export | MIT | Handles geospatial CRS preservation and sliding-window inference cleanly. |
| **Ultralytics YOLO / OBB** | Fast oriented bounding boxes (cars, ships, planes, storage tanks) | AGPL-3.0 (commercial license required for closed products) | Use **OBB (Oriented Bounding Box)** models for rotated vehicles/ships/buildings; verify AGPL compatibility for client projects. |
| **TorchGeo / Detectron2 / MMRotate** | Custom-trained multi-band or SAR models (4+ bands, thermal, GF-2, Sentinel-2) | MIT / Apache-2.0 | Preferred when training on custom local datasets (e.g., Chinese rural buildings, greenhouses, illegal construction change). |

## 2. 16-Bit Satellite Imagery Preparation
Most vision backbones expect 8-bit RGB (`0–255`). Satellite orthophotos (GF-2, Jilin-1, WorldView, Planet, Sentinel-2) are usually 16-bit (`uint16`):
- **Bad**: `arr // 256` (produces pitch-black tiles when pixel values sit in `200–3000`).
- **Good**: Compute global (scene-wide, **not** per-tile!) 2nd and 98th percentiles per RGB band excluding NoData, clip, and linearly stretch to `0–255` `uint8`.
  - Why scene-wide? Per-tile contrast stretching shifts brightness across tile borders, causing false seams and inconsistent model confidence.

## 3. Sliding-Window Overlap Tiling Rules
- **Tile size**: Match model native size (`512×512` or `1024×1024` px).
- **Overlap**: At least `max_object_diameter_px` (typically `128–256` px on `1024` px tiles, i.e., 12%–25%).
- **CRS preservation**: Keep the exact affine transform (`rasterio.windows.transform(window, src.transform)`) for every tile so predicted pixel polygons convert back to real-world coordinates without sub-pixel drift.
- **Discard border-clipped fragments** when an overlapping neighbor tile captures the complete object cleanly, or run IoU/containment deduplication across tile boundaries before final delivery.
