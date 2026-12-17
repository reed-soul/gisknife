# PyQGIS 3 & QGIS 4 (Qt6) Reference

Write PyQGIS code that runs cleanly on both QGIS 3.x (Qt5) and QGIS 4.x (Qt6) unless the user pins a specific version.

## High-Frequency QGIS 3 -> QGIS 4 (Qt6) Breaking Changes

| Area | QGIS 3 (Qt5, deprecated/removed in 4) | QGIS 4 (Qt6) / Dual-Compatible Pattern |
|---|---|---|
| Scoped Qt enums | `Qt.AlignCenter`, `Qt.Horizontal`, `QMessageBox.Yes` | `Qt.AlignmentFlag.AlignCenter`, `Qt.Orientation.Horizontal`, `QMessageBox.StandardButton.Yes` |
| Dialog execution | `dlg.exec_()` | `dlg.exec()` (works in both Qt5 and Qt6) |
| `QVariant` types | `QgsField("name", QVariant.String)` | `from qgis.PyQt.QtCore import QMetaType` -> `QgsField("name", QMetaType.Type.QString)` (or `Qgis` helper) |
| WKB / Geometry enums | `QgsWkbTypes.PolygonGeometry`, `QgsWkbTypes.Point` | `Qgis.GeometryType.Polygon`, `Qgis.WkbType.Point` (QGIS >= 3.30 & 4.x) |
| `QgsVectorFileWriter` | Positional `writeAsVectorFormat(...)` | `QgsVectorFileWriter.writeAsVectorFormatV3(layer, path, ctx, options)` |
| `QgsMessageLog` levels | `Qgis.Info`, `Qgis.Warning` | `Qgis.MessageLevel.Info`, `Qgis.MessageLevel.Warning` |

### Safe Dual-Version Field Helper

```python
from qgis.core import QgsField
try:
    from qgis.PyQt.QtCore import QMetaType
    STRING_TYPE = QMetaType.Type.QString
    DOUBLE_TYPE = QMetaType.Type.Double
    INT_TYPE = QMetaType.Type.Int
except ImportError:
    from qgis.PyQt.QtCore import QVariant
    STRING_TYPE = QVariant.String
    DOUBLE_TYPE = QVariant.Double
    INT_TYPE = QVariant.Int

field = QgsField("area_m2", DOUBLE_TYPE)
```

## Standalone Headless PyQGIS Boilerplate

Never reference `iface` in standalone scripts (only exists inside the QGIS GUI console/plugins):

```python
import os
from qgis.core import QgsApplication, QgsVectorLayer

# Disable GUI platform plugins in headless servers/CI
os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

qgs = QgsApplication([], False)
qgs.initQgis()

try:
    import processing
    from processing.core.Processing import Processing
    Processing.initialize()

    layer = QgsVectorLayer("./work.gpkg|layername=parcels", "parcels", "ogr")
    assert layer.isValid(), "Failed to load layer"

    res = processing.run("native:fixgeometries", {
        "INPUT": layer,
        "OUTPUT": "./fixed.gpkg",
    })
    out = QgsVectorLayer(res["OUTPUT"], "fixed", "ogr")
    assert out.isValid() and out.featureCount() > 0
    print(f"Fixed features: {out.featureCount()}, extent: {out.extent().toString(2)}")
finally:
    qgs.exitQgis()
```

## Safe Attribute & Geometry Editing

Always wrap edits with `with edit(layer):` (auto-commits on success, rolls back on exception):

```python
from qgis.core import edit

with edit(layer):
    idx = layer.fields().indexOf("area_m2")
    for feat in layer.getFeatures():
        area = feat.geometry().area()  # Ensure layer CRS is projected meters!
        layer.changeAttributeValue(feat.id(), idx, round(area, 2))
```

## Running `qgis_process` Across Platforms

- **macOS**: `/Applications/QGIS.app/Contents/MacOS/bin/qgis_process`
- **Windows (OSGeo4W)**: `C:\OSGeo4W\bin\qgis_process-qgis.bat` (or `qgis_process-qgis-ltr.bat`)
- **Linux**: `qgis_process` (often needs `QT_QPA_PLATFORM=offscreen` on headless servers)

Tip: `gisknife doctor` probes these locations automatically and reports the resolved binary in `externalTools.qgisProcess`.
