# Web Maps, GeoLibre & `gis.taoliapp.com` Handoff Reference

## 1. Fast Local QA Preview (`gisknife preview`)
Best for quick visual verification of any local GeoJSON/GPKG/Shapefile/CSV output:

```bash
gisknife preview ./result.geojson -o ./result_preview.html
```

- Embeds the local vector features into a standalone HTML file (safe DOM text popups — no XSS) and loads MapLibre GL JS + basemap tiles over the network.
- For large layers (> 50k features), simplify or convert to GeoParquet / PMTiles / vector tiles rather than embedding megabytes of raw GeoJSON in HTML.

## 2. Editable GeoLibre Maps (`gisknife map`, requires `uv`)
Generate an editable GeoLibre project JSON from local GeoJSON:

```bash
gisknife map ./parcels_clean.geojson -o ./parcels.geolibre.json --title "Parcels"
```

See the core skill's `references/geolibre.md` for styling flags and runtime requirements.

## 3. Custom MapLibre GL JS / Leaflet Guardrails
- **Coordinate order trap**:
  - **MapLibre GL JS** & **GeoJSON**: `[lon, lat]`!
  - **Leaflet**: `[lat, lon]` for `L.map().setView([lat, lon], zoom)` and `L.marker([lat, lon])`, while `L.geoJSON(...)` still reads standard GeoJSON `[lon, lat]`.
- **Escape external property text in popups**: Always use `.setDOMContent(...)` or `textContent`, never raw `innerHTML` with untrusted feature properties.
- **Fit bounds automatically**: Compute the layer bbox (`gisknife inspect`) and fit the map viewport with padding so users never open a blank ocean map.
- **Always show attribution**: Never strip `attributionControl` when using OSM, Carto, MapTiler, or Tianditu tiles.

## 4. `gis.taoliapp.com` Workbench Handoff
When a workflow needs interactive cartographic styling, multi-layer legend/grid PDF print layout, or 3D inspection while keeping local data private in the browser, use `gisknife handoff` to generate a `#wf=` workbench deep link (see core skill `references/hitl-ui.md` and `references/recipes.md`).
