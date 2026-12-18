#!/bin/sh
set -eu
work=$(mktemp -d "${TMPDIR:-/tmp}/gisknife-example.XXXXXX")
cd "$work"
cat > survey.csv <<'CSV'
id,x,y
P1,551130,4181000
P2,552130,4182000
P3,,4183000
CSV
npx --yes gisknife crs convert --csv survey.csv --from EPSG:32610 --to WGS84 -o survey-wgs84.csv
npx --yes gisknife convert survey-wgs84.csv -o survey.geojson
npx --yes gisknife preview survey.geojson -o survey.html
printf '\nOutputs: %s\n' "$work"
