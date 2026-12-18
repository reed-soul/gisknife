#!/usr/bin/env python3
"""Inspect a Sentinel-2 L2A STAC item JSON (local path or URL) and determine
the exact DN-to-surface-reflectance formula without double-applying the
Processing Baseline >= 04.00 radiometric offset.

Usage:
  python3 s2_offset_check.py ./stac_item.json
  python3 s2_offset_check.py https://earth-search.aws.element84.com/v1/collections/sentinel-2-c1-l2a/items/<id>
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from pathlib import Path
from typing import Any

BAND_CANDIDATES = ("red", "nir", "B04", "B08", "green", "B03", "swir16", "B11")


def load_stac_item(source: str) -> dict[str, Any]:
    if source.startswith(("http://", "https://")):
        with urllib.request.urlopen(source, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))
    return json.loads(Path(source).read_text(encoding="utf-8"))


def parse_baseline(props: dict[str, Any]) -> float | None:
    for key in ("s2:processing_baseline", "processing:baseline", "s2:product_uri"):
        val = props.get(key)
        if not val:
            continue
        text = str(val)
        if key == "s2:product_uri" and "_N" in text:
            # e.g. S2A_MSIL2A_20240501T..._N0510_...
            part = text.split("_N", 1)[1][:4]
            if part.isdigit():
                return float(f"{part[:2]}.{part[2:]}")
        try:
            return float(text)
        except ValueError:
            continue
    return None


def inspect_item(item: dict[str, Any]) -> dict[str, Any]:
    props = item.get("properties") or {}
    assets = item.get("assets") or {}
    collection = item.get("collection") or ""
    baseline = parse_baseline(props)
    boa_applied = props.get("earthsearch:boa_offset_applied") is True

    raster_meta = None
    inspected_band = None
    for key in BAND_CANDIDATES:
        asset = assets.get(key)
        if isinstance(asset, dict):
            bands = asset.get("raster:bands")
            if isinstance(bands, list) and bands and isinstance(bands[0], dict):
                if "scale" in bands[0] or "offset" in bands[0]:
                    raster_meta = bands[0]
                    inspected_band = key
                    break

    if boa_applied and collection == "sentinel-2-l2a":
        formula = "DN / 10000.0"
        reason = (
            "earthsearch:boa_offset_applied=true on legacy collection 'sentinel-2-l2a': "
            "pixels are already offset-corrected; do NOT subtract 1000 again. "
            "Prefer collection 'sentinel-2-c1-l2a' for new pipelines."
        )
    elif raster_meta is not None:
        scale = raster_meta.get("scale", 1.0)
        offset = raster_meta.get("offset", 0.0)
        formula = f"DN * {scale} + ({offset})"
        reason = f"Explicit raster:bands metadata found on asset '{inspected_band}'."
    elif baseline is not None and baseline >= 4.0:
        formula = "(DN - 1000.0) / 10000.0"
        reason = f"Processing baseline {baseline:05.2f} >= 04.00 adds +1000 DN offset."
    elif baseline is not None:
        formula = "DN / 10000.0"
        reason = f"Processing baseline {baseline:05.2f} < 04.00 has no +1000 DN offset."
    else:
        formula = "UNKNOWN (verify baseline or band metadata before scaling)"
        reason = "Neither raster:bands scale/offset nor s2:processing_baseline was present."

    return {
        "ok": True,
        "id": item.get("id"),
        "collection": collection or None,
        "datetime": props.get("datetime"),
        "processingBaseline": baseline,
        "boaOffsetApplied": boa_applied,
        "formula": formula,
        "reason": reason,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Check Sentinel-2 L2A reflectance offset formula from a STAC item.")
    parser.add_argument("source", help="Path to local STAC item JSON or HTTP(S) URL")
    args = parser.parse_args()
    try:
        item = load_stac_item(args.source)
        report = inspect_item(item)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
