#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
uv_bin=$(command -v uv)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/source/scripts" "$work/home" "$work/consumer" "$work/bin"
cp "$repo/SKILL.md" "$work/source/"
cp -R "$repo/references" "$work/source/"
cp "$repo/scripts/"geolibre_*.py "$work/source/scripts/"
ln -s "$uv_bin" "$work/bin/uv"
(cd "$work/source" && env HOME="$work/home" CODEX_HOME="$work/codex" XDG_CONFIG_HOME="$work/config" \
  DISABLE_TELEMETRY=1 npm_config_cache="$work/npm" npx --yes skills@1.9.1 add . \
  --agent codex --skill gisknife --global --copy --yes)
installed="$work/home/.agents/skills/gisknife"
test -f "$installed/SKILL.md"
test -f "$installed/references/geolibre.md"
test ! -e "$work/codex/config.toml"
mv "$work/source" "$work/not-on-install-path"
cd "$work/consumer"

env -i HOME="$work/home" CODEX_HOME="$work/codex" PATH="$work/bin" UV_CACHE_DIR="$work/uv-cache" \
  uv run --no-project --python 3.12 --with 'numpy==2.5.5' --with 'rasterio==1.5.2' python - "$installed" <<'PY'
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
import rasterio
from rasterio.transform import from_origin

scripts = Path(sys.argv[1]) / "scripts"


def run(name, *args, error=None):
    call = subprocess.run(
        ["uv", "run", "--no-project", "--python", "3.12", "--script", str(scripts / f"geolibre_{name}.py"), *args],
        capture_output=True, text=True, timeout=240,
    )
    if error is not None:
        assert call.returncode != 0 and error in call.stderr, call.stdout + call.stderr
        return
    assert call.returncode == 0, call.stderr
    result = json.loads(call.stdout)
    assert result["ok"] and Path(result["outputPath"]).is_file(), result
    return result


def layer(name, features, **metadata):
    data = {"type": "FeatureCollection", "features": features, **metadata}
    Path(name).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return data


points = [
    {"type": "Feature", "properties": {"score": score, "name": "样点"},
     "geometry": {"type": "Point", "coordinates": [114 + index / 100, 22 + index / 100]}}
    for index, score in enumerate(["12", "24", "36", "48"])
]
survey = layer("points.geojson", points + [{"type": "Feature", "properties": {"score": 999}, "geometry": None}])
base = layer("base.geojson", [{
    "type": "Feature", "properties": {"name": "范围"}, "geometry": {
        "type": "Polygon", "coordinates": [[[113.99, 21.99], [114.05, 21.99], [114.05, 22.05], [113.99, 21.99]]],
    },
}])
map_path = Path("results/survey.geolibre.json")
map_result = run(
    "map", "base.geojson", "points.geojson", "-o", str(map_path), "--title", "现场检查图",
    "--classify-layer", "points", "--classify", "score", "--classes", "3", "--legend", "得分",
)
map_bytes = map_path.read_bytes()
project = json.loads(map_bytes)
assert project["name"] == "现场检查图"
assert project["basemapVisible"] is False and project["basemapStyleUrl"] == ""
assert [item["geojson"] for item in project["layers"]] == [base, survey]
assert [item["name"] for item in project["layers"]] == ["base", "points"]
assert project["mapView"]["bbox"] == [113.99, 21.99, 114.05, 22.05]
style = project["layers"][1]["style"]
assert style["vectorStyleProperty"] == "score" and style["vectorStyleMode"] == "graduated"
assert [item["value"] for item in style["vectorStyleStops"]] == [12, 24, 36]
assert len({item["color"] for item in style["vectorStyleStops"]}) == 3
assert project["legend"]["title"] == "得分" and project["legend"]["panelVisible"] is True
assert map_result["featureCount"] == 6 and map_result["layerCount"] == 2 and map_result["legend"]
assert any("null geometry" in warning for warning in map_result["warnings"])
run("map", "points.geojson", "-o", str(map_path), error="already exists")
assert map_path.read_bytes() == map_bytes
layer("unprojected.geojson", points, crs={"type": "name", "properties": {"name": "EPSG:3857"}})
run("map", "unprojected.geojson", "-o", "bad.geolibre.json", error="transform the declared CRS")
layer("constant.geojson", points[:1])
run("map", "constant.geojson", "-o", "bad.geolibre.json", "--classify", "score", error="two distinct")
assert not Path("bad.geolibre.json").exists()

grid = from_origin(500000, 4200000, 10, 10)
dem = np.tile(np.arange(8, dtype="float32") * 10, (8, 1))
dem[0, 0] = -9999
with rasterio.open("dem.tif", "w", driver="GTiff", width=8, height=8, count=1,
                   dtype="float32", crs="EPSG:32610", transform=grid, nodata=-9999) as raster:
    raster.write(dem, 1)
    raster.set_band_unit(1, "m")

for operation, expected in [("slope", 45), ("aspect", 270), ("hillshade", 25773)]:
    dest = f"results/{operation}.tif"
    result = run("terrain", operation, "dem.tif", "-o", dest)
    assert result["operation"] == operation and result["validCellCount"] == 63
    with rasterio.open(dest) as raster:
        assert raster.crs.to_epsg() == 32610 and raster.transform == grid and raster.shape == (8, 8)
        np.testing.assert_array_equal(raster.read_masks(1) == 0, dem == -9999)
        assert abs(float(raster.read(1)[4, 4]) - expected) < 0.001

slope = Path("results/slope.tif").read_bytes()
run("terrain", "slope", "dem.tif", "-o", "results/slope.tif", error="already exists")
assert Path("results/slope.tif").read_bytes() == slope
run("terrain", "slope", "dem.tif", "-o", "bad.tif", "--z-factor", "0", error="finite positive")
assert not Path("bad.tif").exists()
print("PASS: installed Skill wrote and verified two map layers, a thematic legend, and three terrain GeoTIFFs without MCP.")
PY
