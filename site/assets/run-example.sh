#!/bin/sh
set -eu
work=$(mktemp -d "${TMPDIR:-/tmp}/gisknife-example.XXXXXX")
cd "$work"
cat > survey.csv <<'CSV'
id,x,y
P1,500000,2500000
P2,501000,2501000
P3,,2502000
CSV
npx --yes gisknife crs convert --csv survey.csv --from EPSG:4547 --to WGS84 -o survey-wgs84.csv
npx --yes gisknife convert survey-wgs84.csv -o survey.geojson
npx --yes gisknife preview survey.geojson -o survey.html
printf '\nOutputs: %s\n' "$work"
