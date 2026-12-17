# QGIS Troubleshooting & China GIS Pitfalls

## 1. Common Runtime & PyQGIS Errors

| Error | Root Cause | Fix |
|---|---|---|
| `NameError: name 'iface' is not defined` | Running GUI-only console code in standalone Python or `qgis_process` | Remove `iface` calls; use `QgsProject.instance()`, `QgsVectorLayer`, and `processing.run(...)` instead of `runAndLoadResults`. |
| `Couldn't load PyQGIS` / `No module named 'qgis'` | System Python used instead of QGIS's bundled Python environment | Launch via QGIS's Python (`python-qgis.bat` on OSGeo4W, `/Applications/QGIS.app/Contents/MacOS/bin/python3` on macOS) or use `qgis_process` CLI instead. |
| `AttributeError: type object 'Qt' has no attribute 'AlignCenter'` | QGIS 4 / Qt6 scoped enum change | Replace with `Qt.AlignmentFlag.AlignCenter` (see `pyqgis-qgis4.md`). |
| `AttributeError: '...' object has no attribute 'exec_'` | Removed in Qt6 | Replace `.exec_()` with `.exec()`. |
| `Feature (...) has invalid geometry` during clip/intersect/union | Self-intersections or unclosed rings | Run `gisknife qa <file> --fix -o clean.geojson` or `native:fixgeometries` before any overlay. |
| `QXcbConnection: Could not connect to display` | Running headless Linux without display server | Set `QT_QPA_PLATFORM=offscreen`. |
| Layer `isValid() == False` | Wrong path, missing `.dbf`/`.shx`, or wrong GPKG sublayer syntax | Check path; for multi-layer GPKG use `path/to/file.gpkg|layername=my_layer`. |

## 2. China GIS Pitfalls in QGIS (Where `gisknife` Saves Hours)

### A. Shapefile Chinese Attribute Mojibake (乱码)
- **Symptom**: Chinese characters appear as `????` or garbled Latin symbols in QGIS attribute tables.
- **Cause**: Legacy Chinese Shapefiles are encoded in `GBK` / `GB18030` / `CP936` without a `.cpg` file, while QGIS defaults to `UTF-8`.
- **Fix**:
  1. Quickest permanent fix: convert to UTF-8 GeoPackage using `gisknife convert legacy.shp -o clean.gpkg` (automatically handles GBK `.cpg`).
  2. In QGIS GUI: Layer Properties -> Source -> Data source encoding -> set to `GBK` / `GB18030`, then export to `.gpkg` (`UTF-8`).

### B. Layer "Flies Away" by Hundreds/Thousands of km (CGCS2000 Zone Prefix / Axis Swap)
- **Symptom**: Data supposed to be in Shenzhen/Guangzhou lands in the ocean or another province.
- **Causes**:
  1. File declares `EPSG:4547` (no zone prefix, X ~ `500000`) but actually contains 8-digit Easting (`385xxxxx` = `EPSG:4526`), or vice versa.
  2. Surveying CAD/CSV exports swap `X = North (~2500000)` and `Y = East (~500000)`.
- **Fix**: Run `gisknife crs convert` or `gisknife inspect` first — `gisknife`'s sniffer flags `4547` vs `4526` and surveying axis swaps explicitly before you load the layer into QGIS.

### C. Basemap Offset (~300–600 m Shift in China)
- **Symptom**: Accurate WGS84 / CGCS2000 GPS/surveying polygons do not align with Gaode (Amap), Tencent, or Baidu XYZ tiles in QGIS.
- **Cause**: Consumer Chinese web basemaps use encrypted `GCJ-02` (Gaode/Tencent) or `BD-09` (Baidu), whereas surveying data and Tianditu (天地图) use `CGCS2000` / `WGS84`.
- **Fix**:
  - **Best practice**: Overlay WGS84/CGCS2000 vector data against **Tianditu (天地图)** WMTS/XYZ (requires a free Tianditu key) or unencrypted satellite imagery (`EPSG:4326`/`EPSG:3857` WGS84).
  - Never silently warp official surveying data into `GCJ-02` without stating the CRS explicitly; use `gisknife crs convert --from WGS84 --to GCJ02` only when overlaying on a `GCJ-02` consumer map, and always label the output CRS and compliance notice.
