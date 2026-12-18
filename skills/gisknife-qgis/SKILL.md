---
name: gisknife-qgis
description: >-
  QGIS 3 and QGIS 4 (Qt6) workflows integrated with the gisknife CLI: inspect
  .qgz/.qgs projects and layers, run headless qgis_process pipelines, write
  PyQGIS 3/4 scripts, fix Qt6/encoding/CRS errors, and pair gisknife data prep
  (CGCS2000 4547/4526, GCJ-02, GBK Shapefiles, QA) with QGIS Processing and
  print layouts. Use whenever the user mentions QGIS, PyQGIS, qgis_process,
  Processing algorithms, .qgz/.qgs files, QGIS 4 / Qt6 migration, or desktop
  QGIS troubleshooting.
license: MIT
metadata:
  author: reed-soul
  version: "0.2.0"
  homepage: "https://gis.taoliapp.com"
---

# gisknife-qgis — QGIS 3/4 & Headless Processing Companion

A run without errors is not a correct run. Inspect inputs first, never guess Processing algorithm IDs or parameter names, verify outputs after every step, and use `gisknife` CLI for fast pre-processing and visual QA around QGIS.

## Runtime Contract (Verify Before Running)

Run `gisknife doctor` first when available. Check `externalTools.qgisProcess` before running headless commands:

| Detected Environment | What the agent may do | What it must not do |
|---|---|---|
| `gisknife` + `qgis_process` available | Prep data with `gisknife`, inspect algorithms with `qgis_process help`, run headless `qgis_process run`, verify output with `gisknife inspect` / `preview`. | Guess algorithm IDs/parameters or claim success without verifying the output file. |
| `gisknife` only (no `qgis_process`) | Run `gisknife` prep/QA/CRS/preview, and deliver runnable PyQGIS or `qgis_process` scripts clearly labeled as **not executed**. | Pretend QGIS ran, invent Processing outputs, or install QGIS unasked. |
| Neither on `PATH` | Write clean, self-contained PyQGIS 3/4 or `qgis_process` scripts with inspection and verification blocks. | Claim local files were modified. |

## Core Rules

1. **Prep Dirty Inputs with `gisknife` Before QGIS**:
   Use `gisknife crs` to resolve China CGCS2000 zone-prefix ambiguity (`EPSG:4547` vs `4526`), surveying X/Y axis swaps, or `GCJ02`/`BD09` offsets; use `gisknife qa --fix` and `gisknife convert` to produce clean UTF-8 GeoPackage (`.gpkg`) inputs so QGIS never chokes on GBK Shapefiles or broken rings.
2. **Inspect Every Layer First**:
   Record CRS, geometry type, feature count, fields, and extent before processing (`gisknife inspect` or PyQGIS layer report). For rasters, also check pixel size, bands, and NoData.
3. **Never Guess Algorithm IDs or Parameter Names**:
   Always query the installed QGIS registry first:
   - Headless: `qgis_process list | grep -i <keyword>` and `qgis_process help <alg_id>`
   - Console: `processing.algorithmHelp("<alg_id>")`
4. **Metric CRS Only for Distances, Areas, Buffers, and Slopes**:
   Run `gisknife crs recommend --file <layer> --check <crs>` (or compute UTM / CGCS2000 3-degree zone). Never measure or buffer in `EPSG:4326`, `EPSG:4490`, `GCJ02`, or `EPSG:3857`.
5. **Verify After Every Step & Return Reproducible Code**:
   Check output feature count, extent, and geometry validity after each Processing call. Always hand back the exact command or PyQGIS script that ran. For client review, generate a quick shareable QA map with `gisknife preview <out.gpkg> -o preview.html`.

## Workflow Routing

| User Intent | Action | Load Reference |
|---|---|---|
| Headless `qgis_process` chain from terminal | Check `gisknife doctor`, inspect with `qgis_process help`, execute, verify | Stay here |
| PyQGIS scripting, standalone Python, QGIS 4 / Qt6 migration | Follow PyQGIS 3/4 dual-compatible patterns | [references/pyqgis-qgis4.md](references/pyqgis-qgis4.md) |
| Errors (`iface is not defined`, Qt6 enum errors, GBK mojibake, layers flying away, Tianditu/GCJ-02 offset) | Diagnose & fix systematically | [references/troubleshooting.md](references/troubleshooting.md) |
| Print layout / choropleth export from QGIS | Pair with cartography QA rules | Skill `gisknife-carto` |
| Spatial analysis workflow design (suitability, hydrology, hotspots) | Follow ordered analysis checkpoints | Skill `gisknife-analysis` |

## Verification-First Research Workflow (Multi-Step Jobs)

For multi-step GIS or remote sensing pipelines (e.g., Sentinel-2 NDVI -> classification -> class areas -> print map), scale rigor to the task:
1. **Scope & Plan First**: Inventory inputs, verify runtimes (`gisknife doctor` + `bash scripts/qgis_python.sh --info`), and present a brief numbered step plan before running heavy processing.
2. **Protect Raw Data**: Keep source files untouched under `data/raw/`; write intermediate outputs to `data/` and final maps/tables to `outputs/`.
3. **Numbered Reproducible Scripts**: Start standalone PyQGIS steps from `scripts/pyqgis_template.py` (works on QGIS 3 & 4 / Qt6 and adds Processing on Windows `python-qgis.bat`) and save as `scripts/01_...py`, `scripts/02_...py`. Run headlessly on macOS/Linux via:
   ```bash
   bash scripts/qgis_python.sh --info
   bash scripts/qgis_python.sh scripts/01_step.py
   ```
4. **Factual Work Report**: For multi-step research/client deliverables, deliver a factual report using [assets/work_report_template.md](assets/work_report_template.md) with verified CRS, counts, area cross-checks, attribution, and compliance notes.

## Headless `qgis_process` Pattern

```bash
# 1. Confirm qgis_process path & gisknife runtime
gisknife doctor

# 2. Prep & validate input with gisknife (clean GPKG, metric CRS check)
gisknife qa ./raw_parcels.geojson --fix -o ./clean.geojson
gisknife convert ./clean.geojson -o ./work.gpkg
gisknife crs recommend --file ./clean.geojson --check EPSG:4326

# 3. Inspect algorithm parameters (never guess)
qgis_process help native:reprojectlayer
qgis_process help native:buffer

# 4. Run headless Processing steps
qgis_process run native:reprojectlayer -- \
  INPUT=./work.gpkg TARGET_CRS=EPSG:4547 OUTPUT=./work_4547.gpkg
qgis_process run native:buffer -- \
  INPUT=./work_4547.gpkg DISTANCE=500 SEGMENTS=8 DISSOLVE=false OUTPUT=./buf_500m.gpkg

# 5. Verify output & build instant visual QA map
gisknife inspect ./buf_500m.gpkg
gisknife qa ./buf_500m.gpkg
gisknife preview ./buf_500m.gpkg -o ./buf_preview.html
```

## PyQGIS Project & Layer Inspection Snippet

```python
from qgis.core import QgsProject, QgsVectorLayer, QgsRasterLayer, QgsWkbTypes

project = QgsProject.instance()
print("Project CRS:", project.crs().authid(), "File:", project.fileName())
for lyr in project.mapLayers().values():
    status = "VALID" if lyr.isValid() else "INVALID"
    print(f"- {lyr.name()} | {status} | CRS={lyr.crs().authid() or 'MISSING'} | Extent={lyr.extent().toString(2)}")
    if isinstance(lyr, QgsVectorLayer):
        print(f"  Vector: {QgsWkbTypes.displayString(lyr.wkbType())}, count={lyr.featureCount()}, fields={[f.name() for f in lyr.fields()]}")
    elif isinstance(lyr, QgsRasterLayer):
        dp = lyr.dataProvider()
        nodata = dp.sourceNoDataValue(1) if dp.sourceHasNoDataValue(1) else None
        print(f"  Raster: {lyr.width()}x{lyr.height()}, px={lyr.rasterUnitsPerPixelX()}, bands={lyr.bandCount()}, nodata={nodata}")
```

## Packaging & Saving Deliverables

- Prefer **GeoPackage (`.gpkg`)** over Shapefile (`.shp`) — no 10-char field truncation, no 2 GB limit, native UTF-8 for Chinese attributes, supports multiple layers and embedded QGIS styles.
- Keep project paths relative (`Project -> Properties -> General -> Save paths: Relative`) before zipping `.qgz` + `.gpkg` for delivery.
