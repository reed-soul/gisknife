# SAR, Change Detection & Classification Accuracy Reference

## 1. Sentinel-1 SAR Guardrails
1. **Linear Power vs Decibels (dB)**:
   - Backscatter in dB is logarithmic: `sigma0_dB = 10 * log10(sigma0_linear)`.
   - **Never** spatially average, resample, or speckle-filter in dB directly — filter/average in **linear power** first, then convert to dB for visualization or thresholding!
2. **Same Orbit Direction for Multi-Date Comparisons**:
   - Keep `ASCENDING` with `ASCENDING` (and `DESCENDING` with `DESCENDING`) and identical incidence geometry. Mixing ascending and descending orbits creates fake "change" on every slope and building facade.
3. **Terrain Correction**:
   - Use **RTC (Radiometrically Terrain Corrected)** products (`gamma0` preferred) in areas with topographic relief to reduce foreshortening and shadow bias.
4. **Typical Polarizations**:
   - `VV`: smooth water looks dark (low backscatter); strong double-bounce on urban buildings.
   - `VH`: sensitive to volume scattering (vegetation canopy, crops); `VH/VV` ratio helps separate crops/forests from bare ground.

## 2. Change Detection Checklist
1. **Match season & phenology**: Compare the same time of year (e.g., July 2024 vs July 2025) unless monitoring a sudden event (wildfire, flood, clear-cut).
2. **Co-register & snap grids**: Both dates must share exact CRS, pixel size, and pixel alignment (`gdalwarp -tap -tr ... -te ...`).
3. **Cloud-mask the union**: Mask pixels cloudy in *either* date before computing differences (`dNDVI`, `dNBR`, ratio).
4. **Vectorize & clean**: After thresholding change pixels, polygonize, filter single-pixel salt-and-pepper noise (minimum mapping unit, e.g. >= 4–9 pixels), run `gisknife qa --fix`, and visually verify with `gisknife preview`.

## 3. Land-Cover Classification & Accuracy Assessment
1. **Avoid Spatial Data Leakage**:
   - Never randomly split adjacent pixels from the same polygon into train and test sets! Split by **spatially disjoint polygons or spatial blocks** so test accuracy isn't artificially inflated.
2. **Report Per-Class Metrics, Not Just Overall Accuracy**:
   - Always compute the confusion matrix, **User's Accuracy (Precision)**, **Producer's Accuracy (Recall)**, **Macro F1**, and **Overall Accuracy**.
   - On imbalanced classes (e.g., 90% forest, 2% water), Overall Accuracy alone is misleading — a classifier predicting "all forest" gets 90% OA!
3. **Area-Adjusted Accuracy (Olofsson et al. 2014)**:
   - When reporting mapped land-cover areas from a stratified sample, adjust class area estimates using the error matrix proportions and report 95% confidence intervals rather than raw pixel counts alone.
