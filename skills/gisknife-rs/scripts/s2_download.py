#!/usr/bin/env python3
"""Download selected Sentinel-2 L2A bands from a STAC item (URL or local JSON)
into a clean local directory, recording reflectance scaling metadata and
attribution alongside the downloaded GeoTIFFs.

- Full-tile band downloads work with Python 3.9+ stdlib only (no extra packages).
- Optional windowed COG cropping (--bbox lon_min lat_min lon_max lat_max) uses
  rasterio + pyproj (run via `uv run --with rasterio --with pyproj python s2_download.py ...`)
  to fetch ONLY the study-area pixels over HTTP Range requests!

Examples:
  python3 s2_download.py --item https://earth-search.aws.element84.com/v1/collections/sentinel-2-c1-l2a/items/<id> \
      --bands red,nir,scl --out ./data/raw/s2_scene
  uv run --with rasterio --with pyproj python s2_download.py --item ./item.json \
      --bands red,nir,green,scl --bbox 113.90 22.48 114.08 22.60 --out ./data/raw/nanshan_s2
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import urllib.request
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))
from s2_offset_check import inspect_item, load_stac_item  # noqa: E402

BAND_ALIASES = {
    "b02": "blue",
    "b03": "green",
    "b04": "red",
    "b08": "nir",
    "b8a": "nir08",
    "b11": "swir16",
    "b12": "swir22",
    "scl": "scl",
}


def resolve_asset_key(assets: dict[str, Any], requested: str) -> str | None:
    req = requested.strip()
    if req in assets:
        return req
    low = req.lower()
    if low in assets:
        return low
    alias = BAND_ALIASES.get(low)
    if alias and alias in assets:
        return alias
    for k in assets:
        if k.lower() == low:
            return k
    return None


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download_full_asset(href: str, dest: Path, timeout: int = 120) -> dict[str, Any]:
    req = urllib.request.Request(href, headers={"User-Agent": "gisknife-rs/0.2.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp, dest.open("wb") as out:
        while True:
            chunk = resp.read(1024 * 256)
            if not chunk:
                break
            out.write(chunk)
    return {"mode": "full-asset", "bytes": dest.stat().st_size, "sha256": sha256_file(dest)}


def download_cropped_cog(href: str, dest: Path, bbox_wgs84: list[float]) -> dict[str, Any]:
    try:
        import rasterio
        from rasterio.warp import transform_bounds
        from rasterio.windows import from_bounds
    except ImportError as exc:
        raise RuntimeError(
            "Cropped COG download (--bbox) requires rasterio. Run via: "
            "uv run --with rasterio python s2_download.py ... (or omit --bbox to download full band)."
        ) from exc

    lon_min, lat_min, lon_max, lat_max = bbox_wgs84
    with rasterio.open(href) as src:
        left, bottom, right, top = transform_bounds("EPSG:4326", src.crs, lon_min, lat_min, lon_max, lat_max)
        window = from_bounds(left, bottom, right, top, transform=src.transform)
        window = window.round_offsets().round_lengths()
        window = window.intersection(rasterio.windows.Window(0, 0, src.width, src.height))
        if window.width <= 0 or window.height <= 0:
            raise ValueError(f"Requested --bbox {bbox_wgs84} does not intersect asset {href}")
        data = src.read(window=window)
        profile = src.profile.copy()
        profile.update(
            {
                "driver": "GTiff",
                "height": int(window.height),
                "width": int(window.width),
                "transform": src.window_transform(window),
                "compress": "DEFLATE",
            }
        )
        with rasterio.open(dest, "w", **profile) as dst:
            dst.write(data)
        return {
            "mode": "cog-window-crop",
            "crs": str(src.crs),
            "width": int(window.width),
            "height": int(window.height),
            "pixelSize": [abs(src.transform.a), abs(src.transform.e)],
            "bytes": dest.stat().st_size,
            "sha256": sha256_file(dest),
        }


def main() -> int:
    parser = argparse.ArgumentParser(description="Download Sentinel-2 L2A bands from a STAC item.")
    parser.add_argument("--item", required=True, help="STAC item URL or local JSON path")
    parser.add_argument("--bands", default="red,nir,scl", help="Comma-separated bands (e.g., red,nir,green,swir16,scl)")
    parser.add_argument("--out", required=True, help="Output directory (created if missing)")
    parser.add_argument(
        "--bbox",
        nargs=4,
        type=float,
        metavar=("LON_MIN", "LAT_MIN", "LON_MAX", "LAT_MAX"),
        help="Optional WGS84 crop bbox (requires rasterio for HTTP Range COG cropping)",
    )
    args = parser.parse_args()

    try:
        item = load_stac_item(args.item)
        assets = item.get("assets") or {}
        offset_report = inspect_item(item)
        out_dir = Path(args.out).resolve()
        out_dir.mkdir(parents=True, exist_ok=True)

        requested = [b.strip() for b in args.bands.split(",") if b.strip()]
        if not requested:
            raise ValueError("Provide at least one band in --bands")

        downloaded: list[dict[str, Any]] = []
        missing: list[str] = []
        for req_band in requested:
            key = resolve_asset_key(assets, req_band)
            if not key:
                missing.append(req_band)
                continue
            href = assets[key].get("href")
            if not href:
                missing.append(req_band)
                continue
            dest = out_dir / f"{key}.tif"
            info = (
                download_cropped_cog(href, dest, args.bbox)
                if args.bbox
                else download_full_asset(href, dest)
            )
            downloaded.append({"band": key, "href": href, "path": str(dest), **info})

        if missing and not downloaded:
            raise ValueError(f"None of the requested bands were found in STAC assets: {missing}")

        metadata = {
            "ok": True,
            "command": "s2_download",
            "itemId": offset_report.get("id"),
            "collection": offset_report.get("collection"),
            "datetime": offset_report.get("datetime"),
            "processingBaseline": offset_report.get("processingBaseline"),
            "reflectanceFormula": offset_report.get("formula"),
            "reflectanceReason": offset_report.get("reason"),
            "cropBboxWgs84": args.bbox,
            "attribution": "Contains modified Copernicus Sentinel data (ESA / Earth Search STAC).",
            "outputDir": str(out_dir),
            "downloaded": downloaded,
            "missingBands": missing,
        }
        meta_path = out_dir / "metadata.json"
        meta_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding="utf-8")
        print(json.dumps(metadata, indent=2, ensure_ascii=False))
        return 0
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
