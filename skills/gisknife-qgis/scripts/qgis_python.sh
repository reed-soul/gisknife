#!/usr/bin/env bash
# Cross-platform headless PyQGIS launcher for macOS and Linux.
# Finds QGIS's bundled Python so `qgis.core` and `processing` import cleanly
# without launching a GUI window.
#
# Usage:
#   bash scripts/qgis_python.sh --info
#   bash scripts/qgis_python.sh 01_reproject_and_buffer.py [args...]
#
# On Windows, use QGIS's python-qgis.bat or python-qgis-ltr.bat directly
# (e.g. C:\OSGeo4W\bin\python-qgis-ltr.bat 01_script.py).
set -euo pipefail

export QT_QPA_PLATFORM="${QT_QPA_PLATFORM:-offscreen}"

find_qgis_python() {
  if [[ -n "${QGIS_PYTHON:-}" && -x "${QGIS_PYTHON}" ]]; then
    printf '%s\n' "${QGIS_PYTHON}"
    return 0
  fi

  # macOS QGIS.app / QGIS-LTR.app bundles
  for app in "/Applications/QGIS.app" "/Applications/QGIS-LTR.app" "${HOME}/Applications/QGIS.app"; do
    if [[ -d "$app" ]]; then
      for py in \
        "$app/Contents/MacOS/bin/python3" \
        "$app/Contents/MacOS/bin/python" \
        "$app/Contents/Resources/python/bin/python3"; do
        if [[ -x "$py" ]]; then
          export QGIS_PREFIX_PATH="$app/Contents/MacOS"
          export PYTHONPATH="$app/Contents/Resources/python:$app/Contents/Resources/python/plugins${PYTHONPATH:+:$PYTHONPATH}"
          export PROJ_LIB="${PROJ_LIB:-$app/Contents/Resources/proj}"
          export GDAL_DATA="${GDAL_DATA:-$app/Contents/Resources/gdal}"
          printf '%s\n' "$py"
          return 0
        fi
      done
    fi
  done

  # Linux / conda / system Python with qgis installed
  for py in python3 python; do
    if command -v "$py" >/dev/null 2>&1; then
      if "$py" -c "import qgis.core" >/dev/null 2>&1; then
        if [[ -d "/usr/share/qgis/python/plugins" ]]; then
          export PYTHONPATH="/usr/share/qgis/python:/usr/share/qgis/python/plugins${PYTHONPATH:+:$PYTHONPATH}"
        fi
        printf '%s\n' "$(command -v "$py")"
        return 0
      fi
    fi
  done

  return 1
}

if ! PY_BIN="$(find_qgis_python)"; then
  cat >&2 <<'JSON'
{
  "ok": false,
  "error": "No QGIS Python environment found on this machine. Install QGIS 3/4, set QGIS_PYTHON, or run gisknife CLI commands instead."
}
JSON
  exit 1
fi

if [[ "${1:-}" == "--info" ]]; then
  exec "$PY_BIN" - <<'PY'
import json, sys
from qgis.core import Qgis
try:
    from osgeo import gdal
    gdal_ver = gdal.__version__
except Exception:
    gdal_ver = None
print(json.dumps({
    "ok": True,
    "python": sys.executable,
    "pythonVersion": sys.version.split()[0],
    "qgisVersion": Qgis.QGIS_VERSION,
    "gdalVersion": gdal_ver,
}, indent=2))
PY
fi

if [[ $# -eq 0 ]]; then
  echo "Usage: bash qgis_python.sh --info | bash qgis_python.sh <script.py> [args...]" >&2
  exit 2
fi

exec "$PY_BIN" "$@"
