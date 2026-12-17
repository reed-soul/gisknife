# Detection Cleaning, Footprint Regularization & Accuracy Scoring

## 1. Post-Processing Order (Metric CRS Mandatory)

Before cleaning, confirm the output layer is in a metric CRS (`gisknife crs recommend --file detections.geojson --check <crs>`):

1. **Repair invalid geometries**: `gisknife qa detections.geojson --fix -o step1_valid.geojson`.
2. **Filter impossible slivers**: Drop polygons below a physically defensible minimum area (document the threshold!):
   - Cars: `< 4 m²`
   - Rooftop solar modules: `< 1.5 m²`
   - Buildings: `< 12–20 m²` (depending on sheds vs houses)
   - Trees (crown polygons): `< 2 m²`
3. **Remove tile-seam duplicates**:
   - Objects split or duplicated along tile overlap margins produce overlapping polygons with IoU > 0.3–0.5 (or high containment > 0.7).
   - Run `python3 scripts/score_and_clean.py clean ...` to apply area/confidence filtering and IoU/containment deduplication (keeping higher-confidence or larger polygon, or dissolving touching split fragments).
4. **Simplify & Regularize (Optional for Buildings)**:
   - Pixel-staircase masks look jagged. Apply slight Douglas-Peucker simplification (`0.2–0.5 m` tolerance) or orthogonal building regularization (e.g., QGIS `native:orthogonalize` or `buildingregulariser`) while checking that area changes by `< 5%`.

## 2. Validation & Scoring (Never Skip!)

1. **Visual Spot-Check**: Generate `gisknife preview cleaned.geojson -o check.html` and inspect 20–50 random areas across dense, sparse, shadowed, and tile-seam regions.
2. **Quantitative Scoring on Hand-Labeled Ground Truth**:
   - Label 2–3 representative test tiles manually (typically 50–200 ground-truth objects).
   - Run `python3 scripts/score_and_clean.py score --pred cleaned.geojson --truth labels.geojson --iou 0.5`.
   - Report **TP, FP, FN, Precision, Recall, F1**, IoU threshold, total evaluated area (km²), and imagery acquisition date.

## 3. Helper Script Usage

```bash
# Clean predictions in a metric GeoJSON (min area filter + IoU deduplication)
python3 scripts/score_and_clean.py clean \
  --input raw_preds.geojson \
  --output cleaned_preds.geojson \
  --min-area 15 \
  --dedup-iou 0.4 \
  --score-field confidence

# Score cleaned predictions against hand-labeled ground truth (in the same metric CRS)
python3 scripts/score_and_clean.py score \
  --pred cleaned_preds.geojson \
  --truth ground_truth.geojson \
  --iou 0.5
```
