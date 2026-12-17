---
name: gisknife-carto
description: >-
  Cartography, map design, symbology, print layouts, and interactive web map
  QA paired with gisknife (preview, map GeoLibre, handoff to gis.taoliapp.com),
  QGIS Print Layout, MapLibre GL JS, and Leaflet. Covers choropleth
  normalization and classification (Jenks, Quantile, Equal Interval),
  colorblind-safe palettes, labeling hierarchy, 300 DPI PDF/PNG print exports,
  attribution, and China map compliance checks. Use when the user asks to
  design a map, style layers, make a choropleth or print layout, export a
  client-ready map, or build a MapLibre/Leaflet/GeoLibre web map.
license: MIT
metadata:
  author: reed-soul
  version: "0.2.0"
  homepage: "https://gis.taoliapp.com"
---

# gisknife-carto — Cartography, Map Design & Visual QA

A map is a communication artifact, not a default random-color layer dump. Normalize thematic quantities properly, pick readable colorblind-safe palettes, include complete map elements (title, legend, scale, source/attribution, CRS), and visually inspect every export before delivery.

## Tool Routing

| Deliverable Goal | Best Path |
|---|---|
| Instant local HTML visual QA map for review | `gisknife preview <layer> -o preview.html` |
| Editable GeoLibre project JSON (`uv` required) | `gisknife map <layer.geojson> -o project.geolibre.json --title '...'` |
| Custom interactive web map (MapLibre GL JS / Leaflet) | [references/web-and-geolibre.md](references/web-and-geolibre.md) |
| Print-ready PDF / 300 DPI PNG with north arrow, scale bar, grid, legend | QGIS Print Layout ([references/print-and-symbology.md](references/print-and-symbology.md)) or `gisknife handoff` to `gis.taoliapp.com` |

## Mandatory Cartographic Guardrails

1. **Normalize Choropleths (Never Map Raw Totals on Uneven Polygons)**:
   - Mapping raw counts (e.g., total population or total incidents) as polygon fill color misleads because larger polygons dominate visually.
   - Normalize to **rates/densities** (`per km²`, `per 10,000 residents`, `% share`), or use **graduated symbols / proportional circles** for raw totals.
2. **Choose Classification & Palette Intentionally**:
   - **Sequential** (e.g., Viridis, YlGnBu, OrRd) for ordered 0→max magnitudes.
   - **Diverging** (e.g., RdBu, BrBG, PuOr) centered on a meaningful midpoint (0, national average, change = 0).
   - **Qualitative** (ColorBrewer Set2 / Okabe-Ito, <= 7–8 classes) for categories; group long-tail categories into `"Other"`.
   - Keep choropleth classes to **4–6 bins**; state the classification method (`Natural Breaks / Jenks`, `Quantile`, `Equal Interval`, or `Manual`) and units in the legend.
3. **Map Export QA Checklist (Inspect Every Export!)**:
   - Title clearly states **what, where, and when** (data year/date).
   - Legend has human-readable labels and units (no raw database field names like `pop_den_24` or ugly floating decimals like `1234.56789`).
   - Scale bar uses a **metric projected CRS** (never compute a static print scale bar in Web Mercator `EPSG:3857` across wide latitudes without noting latitude distortion).
   - Labels do not collide with key boundaries or overflow the neatline; subtle halo/buffer improves legibility over basemaps.
   - Attribution & CRS credit line are visible (e.g., `© OpenStreetMap contributors (ODbL)`, `Overture Maps Foundation`, `CRS: CGCS2000 / EPSG:4547`).
4. **China Map Compliance Notice**:
   - For public-facing or published maps of China, remind the user to use official Standard Map Services (自然资源部标准地图服务 / 天地图) and never claim un-audited web sources are official national maps. Explicitly state `WGS84`/`CGCS2000` vs `GCJ-02`/`BD-09` whenever basemaps are overlaid.

## Workflow Routing

| Task | Load Reference |
|---|---|
| Choropleth symbology, ColorBrewer/Viridis palettes, QGIS Print Layout PyQGIS recipes, 300 DPI export | [references/print-and-symbology.md](references/print-and-symbology.md) |
| MapLibre GL JS, Leaflet, `gisknife preview`, `gisknife map` (GeoLibre), `gis.taoliapp.com` handoff | [references/web-and-geolibre.md](references/web-and-geolibre.md) |
