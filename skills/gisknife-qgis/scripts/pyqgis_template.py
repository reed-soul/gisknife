#!/usr/bin/env python3
"""Starter template for numbered headless PyQGIS step scripts (QGIS 3 & QGIS 4 / Qt6).

Run on macOS/Linux:
  bash scripts/qgis_python.sh 01_step_name.py

Run on Windows (OSGeo4W):
  C:\\OSGeo4W\\bin\\python-qgis-ltr.bat 01_step_name.py
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from qgis.core import Qgis, QgsApplication, QgsVectorLayer


def init_qgis_with_processing() -> QgsApplication:
    qgs = QgsApplication([], False)
    qgs.initQgis()

    # Ensure Processing plugin is importable (especially on Windows python-qgis.bat)
    plugins_dir = Path(QgsApplication.pkgDataPath()) / "python" / "plugins"
    if plugins_dir.exists() and str(plugins_dir) not in sys.path:
        sys.path.insert(0, str(plugins_dir))

    from processing.core.Processing import Processing  # noqa: E402

    Processing.initialize()
    return qgs


def verify_vector(path: str, label: str = "output") -> dict:
    lyr = QgsVectorLayer(path, label, "ogr")
    if not lyr.isValid():
        raise RuntimeError(f"Invalid output vector layer: {path}")
    count = lyr.featureCount()
    if count <= 0:
        raise RuntimeError(f"Output layer has 0 features: {path}")
    return {
        "path": str(Path(path).resolve()),
        "crs": lyr.crs().authid(),
        "featureCount": count,
        "extent": lyr.extent().toString(4),
    }


def main() -> int:
    qgs = init_qgis_with_processing()
    try:
        import processing  # noqa: F401

        # --- Replace with numbered step logic ---
        # Example:
        # res = processing.run("native:fixgeometries", {
        #     "INPUT": "./data/raw/parcels.gpkg",
        #     "OUTPUT": "./data/01_parcels_fixed.gpkg",
        # })
        # summary = verify_vector(res["OUTPUT"], "parcels_fixed")
        summary = {"ok": True, "qgisVersion": Qgis.QGIS_VERSION, "note": "Template initialized cleanly."}
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        return 0
    finally:
        qgs.exitQgis()


if __name__ == "__main__":
    raise SystemExit(main())
