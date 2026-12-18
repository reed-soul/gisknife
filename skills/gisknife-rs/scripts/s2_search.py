#!/usr/bin/env python3
"""Search Sentinel-2 L2A imagery over an area via the public AWS Earth Search STAC API.
No account or API key required. Uses Python 3.9+ stdlib only.

Examples:
  python3 s2_search.py --bbox 113.85 22.45 114.15 22.65 --start 2025-07-01 --end 2025-10-31 --max-clouds 15
  python3 s2_search.py --bbox -5.40 33.20 -4.90 33.70 --start 2025-05-01 --end 2025-07-31 --limit 5
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

# Reuse the exact Baseline >= 04.00 / boa_offset_applied logic from s2_offset_check.py
SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))
from s2_offset_check import inspect_item  # noqa: E402

DEFAULT_API = "https://earth-search.aws.element84.com/v1"
DEFAULT_COLLECTION = "sentinel-2-c1-l2a"
KEY_BANDS = ("blue", "green", "red", "nir", "nir08", "swir16", "swir22", "scl", "visual")


def validate_bbox(bbox: list[float]) -> list[float]:
    if len(bbox) != 4:
        raise ValueError("Expected 4 numbers for --bbox: lon_min lat_min lon_max lat_max")
    lon_min, lat_min, lon_max, lat_max = bbox
    if not (-180 <= lon_min < lon_max <= 180 and -90 <= lat_min < lat_max <= 90):
        raise ValueError(f"Invalid WGS84 bbox: {bbox}. Expected lon_min < lon_max and lat_min < lat_max.")
    return [lon_min, lat_min, lon_max, lat_max]


def build_search_payload(
    bbox: list[float],
    start: str,
    end: str,
    collection: str,
    max_clouds: float,
    limit: int,
) -> dict[str, Any]:
    return {
        "collections": [collection],
        "bbox": validate_bbox(bbox),
        "datetime": f"{start}T00:00:00Z/{end}T23:59:59Z",
        "limit": max(1, min(limit, 50)),
        "query": {
            "eo:cloud_cover": {"lte": max_clouds},
        },
        "sortby": [{"field": "properties.eo:cloud_cover", "direction": "asc"}],
    }


def search_stac(
    payload: dict[str, Any],
    api_url: str = DEFAULT_API,
    timeout: int = 30,
) -> dict[str, Any]:
    url = f"{api_url.rstrip('/')}/search"
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/geo+json, application/json",
            "User-Agent": "gisknife-rs/0.2.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def summarize_features(features: list[dict[str, Any]], api_url: str = DEFAULT_API) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for item in features:
        props = item.get("properties") or {}
        assets = item.get("assets") or {}
        offset_info = inspect_item(item)
        item_id = item.get("id")
        collection = item.get("collection") or DEFAULT_COLLECTION

        self_link = None
        for link in item.get("links") or []:
            if isinstance(link, dict) and link.get("rel") == "self" and link.get("href"):
                self_link = link["href"]
                break
        if not self_link and item_id:
            self_link = f"{api_url.rstrip('/')}/collections/{collection}/items/{item_id}"

        bands_present = [b for b in KEY_BANDS if b in assets]
        results.append(
            {
                "id": item_id,
                "date": str(props.get("datetime") or "")[:10],
                "datetime": props.get("datetime"),
                "cloudCoverPct": props.get("eo:cloud_cover"),
                "collection": collection,
                "epsg": props.get("proj:epsg") or props.get("proj:code"),
                "processingBaseline": offset_info.get("processingBaseline"),
                "reflectanceFormula": offset_info.get("formula"),
                "availableBands": bands_present,
                "itemUrl": self_link,
            }
        )
    return results


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Search Sentinel-2 L2A scenes on public Earth Search STAC (no account needed)."
    )
    parser.add_argument(
        "--bbox",
        nargs=4,
        type=float,
        required=True,
        metavar=("LON_MIN", "LAT_MIN", "LON_MAX", "LAT_MAX"),
        help="Study area bounding box in WGS84 degrees",
    )
    parser.add_argument("--start", required=True, help="Start date (YYYY-MM-DD)")
    parser.add_argument("--end", required=True, help="End date (YYYY-MM-DD)")
    parser.add_argument("--max-clouds", type=float, default=20.0, help="Max tile cloud cover %% (default: 20)")
    parser.add_argument("--limit", type=int, default=10, help="Max scenes returned (default: 10)")
    parser.add_argument(
        "--collection",
        default=DEFAULT_COLLECTION,
        help="STAC collection (default: sentinel-2-c1-l2a; fallback: sentinel-2-l2a)",
    )
    parser.add_argument("--api", default=DEFAULT_API, help="STAC API base URL")
    args = parser.parse_args()

    try:
        payload = build_search_payload(
            bbox=args.bbox,
            start=args.start,
            end=args.end,
            collection=args.collection,
            max_clouds=args.max_clouds,
            limit=args.limit,
        )
        raw = search_stac(payload, api_url=args.api)
        features = raw.get("features") or []
        scenes = summarize_features(features, api_url=args.api)
        print(
            json.dumps(
                {
                    "ok": True,
                    "command": "s2_search",
                    "api": args.api,
                    "collection": args.collection,
                    "bbox": payload["bbox"],
                    "datetime": payload["datetime"],
                    "maxClouds": args.max_clouds,
                    "count": len(scenes),
                    "scenes": scenes,
                },
                indent=2,
                ensure_ascii=False,
            )
        )
        return 0
    except urllib.error.URLError as exc:
        print(json.dumps({"ok": False, "error": f"STAC network error: {exc}"}, indent=2), file=sys.stderr)
        return 1
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
