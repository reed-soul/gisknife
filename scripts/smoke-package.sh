#!/usr/bin/env bash
set -euo pipefail

to_native_path() {
  if command -v cygpath >/dev/null 2>&1; then
    cygpath -w "$1"
  else
    printf '%s\n' "$1"
  fi
}

here=$(cd "$(dirname "$0")" && pwd)
packages=$(cd "${1:?Provide the directory made by pack-candidate.sh}" && pwd)
if command -v sha256sum >/dev/null 2>&1; then
  (cd "$packages" && sha256sum --strict --check SHA256SUMS)
else
  (cd "$packages" && shasum -a 256 -c SHA256SUMS)
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"

tgzs=()
for f in "$packages"/*.tgz; do
  tgzs+=("$(to_native_path "$f")")
done
npm install --ignore-scripts --no-fund --no-audit "${tgzs[@]}"

cli="$work/node_modules/.bin/gisknife"
node_bin=$(command -v node)
node_entry=$(to_native_path "$work/node_modules/gisknife/dist/index.js")
mkdir empty-path
printf '%s\n' 'id,x,y' '样点,500000,2500000' '空行,,0' > survey.csv
(
  unset Path 2>/dev/null || true
  export PATH="$work/empty-path"
  "$node_bin" "$node_entry" crs convert --csv survey.csv --from 4547 --to 84 -o survey-wgs84.csv > crs.json
  "$node_bin" "$node_entry" convert survey-wgs84.csv -o points.geojson > points.json
  if "$node_bin" "$node_entry" convert points.geojson -o missing.gpkg 2> missing-uv.json; then
    echo 'Expected GeoPackage conversion to fail without uv.' >&2
    exit 1
  fi
  if "$node_bin" "$node_entry" map points.geojson -o missing.geolibre.json 2> missing-map-uv.json; then
    echo 'Expected GeoLibre map to fail without uv.' >&2
    exit 1
  fi
)
test ! -e missing.gpkg
test ! -e missing.geolibre.json

wheels=("$packages"/*.whl)
native_whl=$(to_native_path "${wheels[0]}")
export UV_FIND_LINKS="$(to_native_path "$packages")"
export UV_TOOL_DIR="$(to_native_path "$work/uv-tools")"
uv tool run --from "$native_whl" gisknife-engine --capabilities
"$cli" doctor > doctor.json
cat > parcel.geojson <<'JSON'
{"type":"FeatureCollection","features":[{"type":"Feature","properties":{"name":"acceptance-parcel"},"geometry":{"type":"Polygon","coordinates":[[[114,22],[114.01,22],[114.01,22.01],[114,22.01],[114,22]]]}}]}
JSON
"$cli" convert parcel.geojson -o parcel.gpkg > convert.json
"$cli" inspect parcel.gpkg > inspect.json
"$cli" convert parcel.gpkg -o roundtrip.geojson > roundtrip.json
"$cli" qa roundtrip.geojson --fix -o checked.geojson > qa.json
"$cli" sql "SELECT name, ST_Area_Spheroid(geom) AS area_m2, geom FROM ST_Read('checked.geojson')" --result-crs EPSG:4326 -o areas.geojson > sql.json
"$cli" preview areas.geojson -o preview.html > preview.json

cat > sample.osm <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<osm version="0.6">
  <node id="1" lat="22.5000" lon="114.0000"/>
  <node id="2" lat="22.5000" lon="114.0010">
    <tag k="highway" v="traffic_signals"/>
  </node>
  <node id="3" lat="22.5000" lon="114.0020"/>
  <node id="4" lat="22.5010" lon="114.0010"/>
  <node id="5" lat="22.4990" lon="114.0010"/>
  <way id="100">
    <nd ref="1"/><nd ref="2"/><nd ref="3"/>
    <tag k="highway" v="primary"/><tag k="name" v="Main Ave"/>
  </way>
  <way id="200">
    <nd ref="5"/><nd ref="2"/><nd ref="4"/>
    <tag k="highway" v="secondary"/><tag k="name" v="Cross Rd"/>
  </way>
  <relation id="501">
    <member type="way" ref="100" role="from"/>
    <member type="node" ref="2" role="via"/>
    <member type="way" ref="200" role="to"/>
    <tag k="type" v="restriction"/>
    <tag k="restriction" v="no_left_turn"/>
  </relation>
</osm>
XML
"$cli" roadnet build sample.osm -o sample.roadnet.json --plain-dir sample_sumo --geojson sample.roadnet.geojson --no-fillet > roadnet-build.json
"$cli" roadnet validate sample.roadnet.json > roadnet-validate.json

node <<'JS'
const assert = require('node:assert/strict')
const { existsSync, readFileSync } = require('node:fs')
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const crs = read('crs.json')
assert.equal(crs.transformedCount, 1)
assert.equal(crs.skippedCount, 1)
const points = read('points.geojson').features
assert.equal(points.length, 1)
assert.equal(points[0].properties.id, '样点')
assert.deepEqual(points[0].geometry.coordinates, [114, 22.5978229])
assert.match(read('missing-uv.json').error, /uv is not installed/)
assert.match(read('missing-map-uv.json').error, /uv is not installed/)
assert.equal(read('doctor.json').pythonEngine.available, true)
assert.match(String(read('doctor.json').geolibre.mapScript), /geolibre_map\.py$/)
assert.match(String(read('doctor.json').geolibre.terrainScript), /geolibre_terrain\.py$/)
const inspected = read('inspect.json')
assert.equal(inspected.featureCount, 1)
assert.deepEqual(inspected.bbox, [114, 22, 114.01, 22.01])
assert.equal(read('qa.json').issueCount, 0)
const areas = read('areas.geojson').features
assert.equal(areas.length, 1)
assert.equal(areas[0].properties.name, 'acceptance-parcel')
assert.ok(areas[0].properties.area_m2 > 1_000_000 && areas[0].properties.area_m2 < 1_200_000)
assert.equal(read('preview.json').featureCount, 1)
assert.match(readFileSync('preview.html', 'utf8'), /acceptance-parcel/)

const roadnetBuilt = read('roadnet-build.json')
assert.equal(roadnetBuilt.ok, true)
assert.equal(roadnetBuilt.signalsReport.synthesizedPlans, 1)
assert.equal(roadnetBuilt.restrictionsReport.appliedRestrictions, 1)
assert.equal(existsSync('sample_sumo/sample.nod.xml'), true)
assert.equal(existsSync('sample_sumo/sample.edg.xml'), true)
assert.equal(existsSync('sample_sumo/sample.con.xml'), true)
assert.equal(existsSync('sample_sumo/sample.tll.xml'), true)
assert.equal(existsSync('sample.roadnet.geojson'), true)
assert.equal(read('roadnet-validate.json').ok, true)
JS
bash "$here/smoke-geolibre-cli.sh" "$(to_native_path "$node_bin")" "$node_entry"
echo 'PASS: installed CLI, CSV/CRS, GeoPackage, QA, SQL, preview, roadnet, map and terrain (no online map data).'
