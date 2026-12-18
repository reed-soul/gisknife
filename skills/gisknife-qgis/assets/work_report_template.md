# Geospatial Work Report

> Factual record of inputs, numbered reproducible scripts, verified checks, and delivered outputs. Only include numbers actually computed and checked during this run.

## 1. Objective & Scope
- **Question**:
- **Study area**:
- **Time window / imagery date(s)**:
- **Target CRS (metric)**: (e.g., `EPSG:32650` / `EPSG:4547`)
- **Runtime verified (`gisknife doctor` / `qgis_python.sh --info`)**:

## 2. Input Data Inventory
| Layer / File | Source & License | CRS | Type / Resolution | Count / Extent | Pre-Check Notes |
|---|---|---|---|---|---|
| `data/raw/...` | | | | | |

*(Original files in `data/raw/` were never modified.)*

## 3. Executed Pipeline (Numbered Scripts & Commands)
1. **`01_prep_and_crs`** —
2. **`02_analysis_or_index`** —
3. **`03_map_and_export`** —

## 4. Verification & Cross-Checks
- [ ] **CRS & units check**: Verified via `gisknife crs recommend --check <crs>` (no geographic degree or EPSG:3857 area distortion).
- [ ] **Geometry validity**: Verified via `gisknife qa` (`invalidCount = 0`).
- [ ] **Numerical cross-check**: (e.g., sum of classified pixel areas matches study-area polygon within `< 0.5%`; reflectance/NDVI falls in `[-1, 1]`; buffer area matches `pi * r^2`).
- [ ] **Visual QA**: Checked exported map (`outputs/map_300dpi.png` or `outputs/preview.html`) for clipping, legend units, scale bar, and alignment.

## 5. Key Results
| Class / Metric | Value | Unit | Share (%) |
|---|---|---|---|
| | | | |

## 6. Deliverables, Attribution & Limitations
- **Delivered files**:
- **Attribution**: (e.g., `Contains modified Copernicus Sentinel data`, `© OpenStreetMap contributors (ODbL)`)
- **Compliance notice**: (if China maps: note `WGS84`/`CGCS2000` vs `GCJ-02` and official standard map requirements for public publication)
- **Known limitations / assumptions**:
