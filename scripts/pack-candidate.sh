#!/usr/bin/env bash
set -euo pipefail

to_native_path() {
  if command -v cygpath >/dev/null 2>&1; then
    cygpath -w "$1"
  else
    printf '%s\n' "$1"
  fi
}

root=$(cd "$(dirname "$0")/.." && pwd)
destination=${1:-"$root/tmp/candidate"}
mkdir -p "$destination"
destination=$(cd "$destination" && pwd)
native_destination=$(to_native_path "$destination")
cd "$root"
if compgen -G "$destination/*.tgz" >/dev/null || compgen -G "$destination/*.whl" >/dev/null || compgen -G "$destination/*.tar.gz" >/dev/null; then
  echo 'Choose an empty package destination; do not mix different builds.' >&2
  exit 1
fi
pnpm build
for package in packages/*; do
  pnpm --dir "$package" pack --pack-destination "$native_destination"
done
uv build python/gisknife-engine --out-dir "$native_destination"
if command -v sha256sum >/dev/null 2>&1; then
  (cd "$destination" && sha256sum ./*.tgz ./*.whl ./*.tar.gz > SHA256SUMS)
else
  (cd "$destination" && shasum -a 256 ./*.tgz ./*.whl ./*.tar.gz > SHA256SUMS)
fi
