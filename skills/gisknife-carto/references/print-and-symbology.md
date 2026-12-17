# Print Layouts, Symbology & Cartographic Export Reference

## 1. Classification Method Cheat Sheet

| Method | Best When | Watch Out For |
|---|---|---|
| **Natural Breaks (Jenks)** | Clustered or skewed real-world data | Break values are dataset-specific — not directly comparable across multiple maps (e.g. 2020 vs 2025). |
| **Quantile** | Comparing relative rankings across regions | Can put wildly different values in the same top bin; label exact ranges clearly. |
| **Equal Interval** | Familiar uniform ranges (percentages, temperatures) | Leaves bins empty on heavily skewed data. |
| **Manual / Fixed Breaks** | Comparing two dates or policy thresholds | Always use identical breaks & palette across small-multiple comparison maps! |

## 2. Colorblind-Safe Palettes (Hex Quick Reference)

- **Sequential (5-class YlGnBu)**: `#ffffcc`, `#a1dab4`, `#41b6c4`, `#2c7fb8`, `#253494`
- **Sequential (5-class OrRd)**: `#fef0d9`, `#fdcc8a`, `#fc8d59`, `#e34a33`, `#b30000`
- **Diverging (5-class RdBu, neutral center)**: `#ca0020`, `#f4a582`, `#f7f7f7`, `#92c5de`, `#0571b0`
- **Qualitative (Okabe-Ito)**: `#0072B2`, `#E69F00`, `#009E73`, `#CC79A7`, `#56B4E9`, `#D55E00`, `#F0E442`

## 3. QGIS Print Layout Export Pattern (PyQGIS 3 & 4 Compatible)

Always set explicit page size (e.g., A4 landscape `297 × 210 mm`), map extent with 5–10% padding, legend bound to filtered layers, metric scale bar, attribution label, and export at **300 DPI** (PNG) or vector **PDF**:

```python
from qgis.core import (
    QgsLayoutExporter,
    QgsLayoutItemLabel,
    QgsLayoutItemLegend,
    QgsLayoutItemMap,
    QgsLayoutItemScaleBar,
    QgsLayoutPoint,
    QgsLayoutSize,
    QgsPrintLayout,
    QgsProject,
    QgsUnitTypes,
)

project = QgsProject.instance()
layout = QgsPrintLayout(project)
layout.initializeDefaults()  # A4 landscape default
layout.setName("ExportMap")

map_item = QgsLayoutItemMap(layout)
map_item.setRect(20, 20, 200, 160)
map_item.attemptMove(QgsLayoutPoint(12, 22, QgsUnitTypes.LayoutMillimeters))
map_item.attemptResize(QgsLayoutSize(215, 175, QgsUnitTypes.LayoutMillimeters))
extent = target_layer.extent()
extent.scale(1.1)  # 10% visual breathing room
map_item.setExtent(extent)
map_item.setFrameEnabled(True)
layout.addLayoutItem(map_item)

title = QgsLayoutItemLabel(layout)
title.setText("Parcel Density by Subdistrict (2025)")
title.attemptMove(QgsLayoutPoint(12, 6, QgsUnitTypes.LayoutMillimeters))
title.attemptResize(QgsLayoutSize(270, 12, QgsUnitTypes.LayoutMillimeters))
layout.addLayoutItem(title)

legend = QgsLayoutItemLegend(layout)
legend.setTitle("Legend")
legend.setLinkedMap(map_item)
legend.attemptMove(QgsLayoutPoint(232, 22, QgsUnitTypes.LayoutMillimeters))
layout.addLayoutItem(legend)

scalebar = QgsLayoutItemScaleBar(layout)
scalebar.setLinkedMap(map_item)
scalebar.setStyle("Single Box")
scalebar.setUnits(QgsUnitTypes.DistanceKilometers)
scalebar.setUnitLabel("km")
scalebar.attemptMove(QgsLayoutPoint(16, 182, QgsUnitTypes.LayoutMillimeters))
layout.addLayoutItem(scalebar)

exporter = QgsLayoutExporter(layout)
img_settings = QgsLayoutExporter.ImageExportSettings()
img_settings.dpi = 300
res = exporter.exportToImage("./map_300dpi.png", img_settings)
assert res == QgsLayoutExporter.Success, f"Export failed with code {res}"
```

## 4. Visual QA Before Handing Back
After exporting PNG/PDF:
- Check file exists and is non-empty.
- Open or inspect dimensions (A4 @ 300 DPI ≈ `3508 × 2480 px`).
- Verify nothing is clipped at page edges, legend text is readable, and attribution + CRS are present.
