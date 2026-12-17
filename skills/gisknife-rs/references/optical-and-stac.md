# Optical Imagery, STAC Catalogs, Spectral Indices & GEE

## 1. Open STAC & Imagery Sources

| Collection | Resolution | Best Source / STAC Endpoint | Key Notes |
|---|---|---|---|
| Sentinel-2 L2A (Collection 1) | 10 m / 20 m / 60 m | AWS Earth Search (`sentinel-2-c1-l2a`), Microsoft Planetary Computer (`sentinel-2-l2a`), Copernicus Data Space | Prefer `sentinel-2-c1-l2a` over legacy `sentinel-2-l2a` on Earth Search. Always run `scripts/s2_offset_check.py`. |
| Landsat 8/9 Collection 2 L2 | 30 m (optical), 100 m (thermal) | Planetary Computer (`landsat-c2-l2`), USGS M2M, Earth Search | Surface reflectance formula: `DN * 0.0000275 - 0.2` (mask `DN == 0`). |
| Sentinel-1 GRD / RTC | 10 m | Planetary Computer (`sentinel-1-rtc`), ASF DAAC, Copernicus | Prefer **RTC (Radiometrically Terrain Corrected)** over raw GRD in hilly/mountainous terrain. |
| Copernicus DEM GLO-30 | 30 m | AWS Open Data (`copernicus-dem-30m`), Planetary Computer | Vertical datum is EGM2008; reproject to metric CRS (bilinear) before slope/hydrology. |

## 2. Sentinel-2 & Landsat 8/9 Band Mapping

| Role | Sentinel-2 Band (Res) | Landsat 8/9 Band (Res) |
|---|---|---|
| Blue | `B02` (10 m) | `SR_B2` (30 m) |
| Green | `B03` (10 m) | `SR_B3` (30 m) |
| Red | `B04` (10 m) | `SR_B4` (30 m) |
| Red Edge | `B05/B06/B07/B8A` (20 m) | — |
| NIR | `B08` (10 m) / `B8A` (20 m) | `SR_B5` (30 m) |
| SWIR 1 | `B11` (20 m) | `SR_B6` (30 m) |
| SWIR 2 | `B12` (20 m) | `SR_B7` (30 m) |
| Cloud Mask | `SCL` (20 m) | `QA_PIXEL` (30 m) |

## 3. Standard Spectral Indices (Compute on Scaled Surface Reflectance!)

Guard denominator against zero (`abs(denom) < 1e-6 -> NaN`) and output `float32`:

| Index | Formula | Primary Use |
|---|---|---|
| **NDVI** | `(NIR - Red) / (NIR + Red)` | Vegetation vigor & greenness |
| **NDWI (McFeeters)** | `(Green - NIR) / (Green + NIR)` | Open water bodies |
| **MNDWI (Xu)** | `(Green - SWIR1) / (Green + SWIR1)` | Urban water (suppresses built-up noise better than NDWI) |
| **NDBI** | `(SWIR1 - NIR) / (SWIR1 + NIR)` | Built-up / impervious surfaces (confusable with bare soil — pair with NDVI) |
| **NBR** | `(NIR - SWIR2) / (NIR + SWIR2)` | Burn severity (`dNBR = NBR_pre - NBR_post`) |
| **EVI** | `2.5 * (NIR - Red) / (NIR + 6*Red - 7.5*Blue + 1)` | Dense canopy (requires properly scaled `[0, 1]` reflectance — **breaks on raw DN!**) |

## 4. Google Earth Engine (GEE) Guardrails
- Always use harmonized Sentinel-2 (`COPERNICUS/S2_SR_HARMONIZED`), **not** deprecated `COPERNICUS/S2_SR` (which shifts by +1000 after Jan 2022).
- Use `GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED` (Cloud Score+) or `SCL` masking rather than relying solely on scene-level `CLOUDY_PIXEL_PERCENTAGE`.
- Pass explicit `scale`, `crs`, and `maxPixels` on `reduceRegion` / `Export.image.toDrive` (never rely on map zoom scale!).
- Prefer `median()` composites for cloud-free seasonal mosaics; prefer `max()` NDVI only when intentionally targeting peak greenness.
