#!/usr/bin/env python3
"""Clean GeoAI polygon detections (min-area filter + tile-seam IoU NMS dedup)
and score predictions against hand-labeled ground truth (Precision/Recall/F1).

Requires Python 3.9+ and shapely (available via `uv run --with shapely`).
All inputs MUST already be in a metric projected CRS (e.g., UTM or CGCS2000 4547).
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any


def _require_shapely():
    try:
        from shapely.geometry import mapping, shape
        from shapely.strtree import STRtree
        from shapely.validation import make_valid
        return shape, mapping, STRtree, make_valid
    except ImportError as exc:
        raise RuntimeError(
            "shapely is required. Run via: uv run --with shapely python3 score_and_clean.py ..."
        ) from exc


def load_features(path: str) -> list[dict[str, Any]]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if data.get("type") == "FeatureCollection":
        return list(data.get("features") or [])
    if data.get("type") == "Feature":
        return [data]
    raise ValueError(f"Unsupported GeoJSON root type: {data.get('type')}")


def cmd_clean(args: argparse.Namespace) -> dict[str, Any]:
    shape, mapping, STRtree, make_valid = _require_shapely()
    raw = load_features(args.input)
    valid_items: list[tuple[float, float, Any, dict[str, Any]]] = []
    dropped_invalid = 0
    dropped_small = 0

    for feat in raw:
        geom_raw = feat.get("geometry")
        if not geom_raw:
            dropped_invalid += 1
            continue
        geom = shape(geom_raw)
        if not geom.is_valid:
            geom = make_valid(geom)
        if geom.is_empty or geom.area <= 0:
            dropped_invalid += 1
            continue
        if geom.area < args.min_area:
            dropped_small += 1
            continue
        props = dict(feat.get("properties") or {})
        score = float(props.get(args.score_field, 1.0)) if args.score_field else 1.0
        valid_items.append((score, geom.area, geom, props))

    # Sort descending by confidence score, then area (NMS priority)
    valid_items.sort(key=lambda t: (t[0], t[1]), reverse=True)
    geoms = [item[2] for item in valid_items]
    tree = STRtree(geoms) if geoms else None

    suppressed = [False] * len(valid_items)
    kept_features: list[dict[str, Any]] = []
    dropped_dups = 0

    for i, (score, area, geom, props) in enumerate(valid_items):
        if suppressed[i]:
            continue
        out_props = dict(props)
        out_props["area_m2"] = round(area, 2)
        kept_features.append({"type": "Feature", "properties": out_props, "geometry": mapping(geom)})
        if tree is None:
            continue
        for j in tree.query(geom):
            j = int(j)
            if j <= i or suppressed[j]:
                continue
            other = geoms[j]
            inter = geom.intersection(other).area
            if inter <= 0:
                continue
            union = area + other.area - inter
            iou = inter / union if union > 0 else 0.0
            containment = inter / min(area, other.area)
            if iou >= args.dedup_iou or containment >= args.containment:
                suppressed[j] = True
                dropped_dups += 1

    Path(args.output).write_text(
        json.dumps({"type": "FeatureCollection", "features": kept_features}, ensure_ascii=False),
        encoding="utf-8",
    )
    return {
        "ok": True,
        "command": "clean",
        "inputCount": len(raw),
        "keptCount": len(kept_features),
        "droppedInvalidOrEmpty": dropped_invalid,
        "droppedBelowMinArea": dropped_small,
        "droppedDuplicates": dropped_dups,
        "minAreaM2": args.min_area,
        "dedupIou": args.dedup_iou,
        "outputPath": str(Path(args.output).resolve()),
    }


def cmd_score(args: argparse.Namespace) -> dict[str, Any]:
    shape, _, STRtree, make_valid = _require_shapely()
    preds_raw = load_features(args.pred)
    truth_raw = load_features(args.truth)

    def to_geoms(feats: list[dict[str, Any]]) -> list[Any]:
        out = []
        for f in feats:
            if not f.get("geometry"):
                continue
            g = shape(f["geometry"])
            if not g.is_valid:
                g = make_valid(g)
            if not g.is_empty and g.area > 0:
                out.append(g)
        return out

    preds = to_geoms(preds_raw)
    truths = to_geoms(truth_raw)
    tree = STRtree(truths) if truths else None

    matched_truth = set()
    tp = 0
    for pg in preds:
        if tree is None:
            continue
        best_iou = 0.0
        best_idx = -1
        for idx in tree.query(pg):
            idx = int(idx)
            if idx in matched_truth:
                continue
            tg = truths[idx]
            inter = pg.intersection(tg).area
            if inter <= 0:
                continue
            union = pg.area + tg.area - inter
            iou = inter / union if union > 0 else 0.0
            if iou > best_iou:
                best_iou = iou
                best_idx = idx
        if best_idx >= 0 and best_iou >= args.iou:
            matched_truth.add(best_idx)
            tp += 1

    fp = len(preds) - tp
    fn = len(truths) - tp
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0

    return {
        "ok": True,
        "command": "score",
        "iouThreshold": args.iou,
        "predCount": len(preds),
        "truthCount": len(truths),
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Clean and score GeoAI polygon detections (metric CRS).")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_clean = sub.add_parser("clean", help="Filter slivers and deduplicate tile-seam overlaps")
    p_clean.add_argument("--input", required=True, help="Input metric GeoJSON")
    p_clean.add_argument("--output", required=True, help="Output cleaned GeoJSON")
    p_clean.add_argument("--min-area", type=float, default=10.0, help="Minimum polygon area in m^2 (default: 10)")
    p_clean.add_argument("--dedup-iou", type=float, default=0.4, help="IoU threshold to drop duplicate overlaps")
    p_clean.add_argument("--containment", type=float, default=0.75, help="Containment threshold to drop nested fragments")
    p_clean.add_argument("--score-field", default="confidence", help="Optional confidence property for NMS priority")

    p_score = sub.add_parser("score", help="Score detections against hand-labeled ground truth")
    p_score.add_argument("--pred", required=True, help="Predicted metric GeoJSON")
    p_score.add_argument("--truth", required=True, help="Ground-truth metric GeoJSON")
    p_score.add_argument("--iou", type=float, default=0.5, help="IoU match threshold (default: 0.5)")

    args = parser.parse_args()
    try:
        res = cmd_clean(args) if args.cmd == "clean" else cmd_score(args)
        print(json.dumps(res, indent=2, ensure_ascii=False))
        return 0
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
