# Spatial SQL Reference (DuckDB Spatial & PostGIS)

## 1. DuckDB Spatial (`gisknife sql`)

`gisknife sql` runs DuckDB with the `spatial` extension (and `httpfs` for remote GeoParquet/Overture) and writes results directly to local spatial files or compact JSON summaries.

### Golden Guardrails for DuckDB Spatial
1. **Units**: `ST_Area(geom)` and `ST_Length(geom)` are planar in the geometry's units. On `EPSG:4326`, they return **square degrees / degrees**!
   - Use `ST_Area_Spheroid(geom)` / `ST_Length_Spheroid(geom)` for lon/lat WGS84 geometries (note DuckDB axis order carefully — test on a known 1°x1° box or a reference polygon!), **or** explicitly `ST_Transform(geom, 'EPSG:4326', 'EPSG:4547', always_xy := true)` to a metric CRS first.
2. **Axis order (`always_xy := true`)**: DuckDB's `ST_Transform` follows PROJ/EPSG authority axis order (`lat, lon` for EPSG:4326) unless `always_xy := true` is passed! Always verify one transformed coordinate against `gisknife crs convert` before trusting batch results.
3. **`--result-crs` is metadata only**: Passing `--result-crs EPSG:4547` labels the output file's CRS; it does **not** transform coordinates.
4. **Never dump full geometries into stdout**: Always pass `-o result.geojson` / `-o result.parquet` / `-o result.gpkg` for spatial outputs, and use aggregate queries (`COUNT`, `SUM`, `AVG`) for tabular summaries.

### GeoParquet & Overture Predicate Pushdown
Filter on the `bbox` struct columns BEFORE running `ST_Intersects` so DuckDB skips irrelevant row groups:

```sql
SELECT id, names.primary AS name, geometry
FROM read_parquet('s3://overturemaps-us-west-2/release/.../*.parquet')
WHERE bbox.xmin <= 114.10 AND bbox.xmax >= 113.90
  AND bbox.ymin <= 22.60  AND bbox.ymax >= 22.45
  AND ST_Intersects(geometry, ST_GeomFromText('POLYGON((...))'));
```

## 2. PostGIS Query & Index Guardrails

1. **Verify SRID and Geometry Validity First**:
   ```sql
   SELECT Find_SRID('public', 'parcels', 'geom');
   SELECT COUNT(*) FILTER (WHERE NOT ST_IsValid(geom)) AS invalid_cnt,
          COUNT(*) FILTER (WHERE geom IS NULL) AS null_cnt
   FROM public.parcels;
   ```
2. **Always Ensure a GiST Spatial Index Exists Before Joins**:
   ```sql
   CREATE INDEX IF NOT EXISTS parcels_geom_gix ON public.parcels USING GIST (geom);
   ANALYZE public.parcels;
   ```
3. **Use `ST_DWithin`, Never `ST_Distance(...) < d` in `WHERE`**:
   - `WHERE ST_Distance(a.geom, b.geom) < 500` **cannot use a GiST index** (full Cartesian scan!).
   - `WHERE ST_DWithin(a.geom, b.geom, 500)` uses the GiST index (for `geometry` in metric CRS, or cast to `geography` for geodesic meters).
4. **Keep `geom` Untransformed on the Indexed Side**:
   - Bad: `WHERE ST_Intersects(ST_Transform(a.geom, 4547), b.geom)` (defeats index on `a.geom`).
   - Good: transform the smaller/query side (`b.geom`) to match `a.geom`'s SRID, or store both tables in the same metric SRID.
5. **Inspect Query Plans (`EXPLAIN (ANALYZE, BUFFERS)`)**:
   Confirm `Index Scan using ..._gix` appears instead of `Nested Loop` + `Seq Scan` on large tables.
6. **Avoid `ST_Union` on Millions of Polygons in One Shot**:
   Pre-cluster or tile with `ST_Subdivide(geom, 256)` for very complex boundary polygons (e.g., coastlines or county borders with >10k vertices) to speed up `ST_Intersects` by 10x–100x.
