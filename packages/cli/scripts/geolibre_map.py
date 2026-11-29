# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["geolibre==3.11.0"]
# ///

import argparse
import json
import math
import os
import re
import sys
import tempfile
from pathlib import Path

from geolibre import authoring, project as geolibre_project
from geolibre.color_ramp import VECTOR_COLOR_RAMPS

MAX_INPUT_BYTES = 50 * 1024 * 1024
MAX_LAYERS = 16
MAX_LAT = 85.051129
COORDINATE_SHAPES = {
    "Point": (),
    "MultiPoint": (1,),
    "LineString": (2,),
    "MultiLineString": (1, 2),
    "Polygon": (1, 4),
    "MultiPolygon": (1, 1, 4),
}
WGS84_NAMES = {
    "wgs84",
    "epsg:4326",
    "ogc:crs84",
    "urn:ogc:def:crs:ogc:1.3:crs84",
    "urn:ogc:def:crs:epsg::4326",
    "http://www.opengis.net/def/crs/epsg/0/4326",
}
DECIMAL = re.compile(r"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")


def json_number(value):
    number = float(value)
    if not math.isfinite(number):
        raise ValueError("GeoJSON may not contain NaN or infinite numbers.")
    return number


def include_coordinates(coordinates, shape, bounds, *, ring):
    if not isinstance(coordinates, list):
        raise ValueError("coordinates must be an array")
    if shape:
        minimum, *rest = shape
        if len(coordinates) < minimum:
            raise ValueError(f"coordinate group needs at least {minimum} entries")
        if ring and not rest and coordinates[0] != coordinates[-1]:
            raise ValueError("polygon ring is not closed")
        for child in coordinates:
            include_coordinates(child, rest, bounds, ring=ring)
        return
    if len(coordinates) not in (2, 3) or any(
        type(value) not in (int, float) or not math.isfinite(value) for value in coordinates
    ):
        raise ValueError("positions need two or three finite numeric coordinates")
    longitude, latitude = coordinates[:2]
    if not (-180 <= longitude <= 180 and -MAX_LAT <= latitude <= MAX_LAT):
        raise ValueError(f"expected WGS84 longitude/latitude within Web Mercator (±{MAX_LAT}° latitude)")
    bounds[0] = min(bounds[0], longitude)
    bounds[1] = min(bounds[1], latitude)
    bounds[2] = max(bounds[2], longitude)
    bounds[3] = max(bounds[3], latitude)


def include_geometry(geometry, bounds):
    if not isinstance(geometry, dict):
        raise ValueError("geometry must be an object or null")
    kind = geometry.get("type")
    if kind == "GeometryCollection":
        children = geometry.get("geometries")
        if not isinstance(children, list) or not children:
            raise ValueError("GeometryCollection needs at least one geometry")
        for child in children:
            include_geometry(child, bounds)
    elif isinstance(kind, str) and kind in COORDINATE_SHAPES:
        include_coordinates(geometry.get("coordinates"), COORDINATE_SHAPES[kind], bounds, ring="Polygon" in kind)
    else:
        raise ValueError("unsupported GeoJSON geometry type")


def read_layer(path, byte_budget, bounds):
    if not path.is_file():
        raise ValueError(f"Not a local GeoJSON file: {path}")
    with path.open("rb") as stream:
        raw = stream.read(byte_budget + 1)
    if len(raw) > byte_budget:
        raise ValueError("Combined GeoJSON inputs exceed 50 MiB; use a smaller dataset.")
    try:
        data = json.loads(raw.decode("utf-8-sig"), parse_float=json_number, parse_constant=json_number)
    except (ValueError, RecursionError) as error:
        raise ValueError(f"Invalid GeoJSON in {path.name}: {error}") from error
    if not isinstance(data, dict) or data.get("type") != "FeatureCollection":
        raise ValueError(f"{path.name}: expected a WGS84 GeoJSON FeatureCollection.")
    if data.get("crs") is not None:
        crs = data["crs"]
        properties = crs.get("properties") if isinstance(crs, dict) and crs.get("type") == "name" else None
        name = properties.get("name") if isinstance(properties, dict) else None
        if not isinstance(name, str) or name.casefold() not in WGS84_NAMES:
            raise ValueError(f"{path.name}: transform the declared CRS to WGS84 before mapping.")
    features = data.get("features")
    if not isinstance(features, list) or not features:
        raise ValueError(f"{path.name}: FeatureCollection has no features.")
    missing = 0
    for index, feature in enumerate(features, start=1):
        if (
            not isinstance(feature, dict) or feature.get("type") != "Feature"
            or "geometry" not in feature or "properties" not in feature
            or (feature["properties"] is not None and not isinstance(feature["properties"], dict))
        ):
            raise ValueError(f"{path.name}: invalid Feature at position {index}.")
        if feature["geometry"] is None:
            missing += 1
            continue
        try:
            include_geometry(feature["geometry"], bounds)
        except (ValueError, OverflowError, RecursionError) as error:
            raise ValueError(f"{path.name}: feature {index}: {error}") from error
    if missing == len(features):
        raise ValueError(f"{path.name}: no features have drawable geometry.")
    return data, len(raw), missing


def numeric_property(value):
    if isinstance(value, str) and DECIMAL.fullmatch(value.strip()):
        value = float(value)
    return type(value) in (int, float) and math.isfinite(value)


def map_project(args):
    requested = args.output.expanduser()
    output = requested.parent.resolve() / requested.name
    suffix = ".geolibre.json"
    stem = output.name.removesuffix(suffix)
    if not output.name.endswith(suffix) or not stem.strip():
        raise ValueError("Use a new output path ending in .geolibre.json.")
    title = stem if args.title is None else args.title.strip()
    if not title.strip():
        raise ValueError("Project title may not be blank.")
    if output.exists() or output.is_symlink():
        raise FileExistsError(f"Output already exists: {output}")
    if len(args.inputs) > MAX_LAYERS:
        raise ValueError(f"Use at most {MAX_LAYERS} layers in one project.")
    names = args.layer_name or [path.stem for path in args.inputs]
    if len(names) != len(args.inputs) or any(not name.strip() for name in names):
        raise ValueError("Supply one non-empty --layer-name for each input, or omit all layer names.")
    if len({name.casefold() for name in names}) != len(names):
        raise ValueError("Layer names must be unique; use --layer-name to disambiguate.")
    if args.classify is not None:
        if not args.classify.strip():
            raise ValueError("Classification field may not be blank.")
        target = args.classify_layer or (names[0] if len(names) == 1 else None)
        if target not in names:
            raise ValueError("Use --classify-layer with the exact name of a layer in the project.")
    elif any(value is not None for value in (args.classify_layer, args.classes, args.colormap, args.scheme)):
        raise ValueError("Classification options require --classify FIELD.")

    project = geolibre_project.build_empty_project(title)
    project.update(basemapStyleUrl="", basemapVisible=False)
    bounds = [math.inf, math.inf, -math.inf, -math.inf]
    byte_budget = MAX_INPUT_BYTES
    warnings = []
    for name, path in zip(names, args.inputs, strict=True):
        data, size, missing = read_layer(path.expanduser(), byte_budget, bounds)
        byte_budget -= size
        if missing:
            warnings.append(f"{name}: retained {missing} features with null geometry; they are not drawn.")
        layer_id = authoring.add_layer(project, geolibre_project.geojson_layer(name, data))
        if args.classify and name == target:
            values = [
                (feature["properties"] or {}).get(args.classify)
                for feature in data["features"]
                if feature["geometry"] is not None
            ]
            if not all(numeric_property(value) for value in values):
                raise ValueError(f"{name}: field {args.classify!r} must be finite and numeric in every drawable feature.")
            class_count = args.classes or 5
            style = authoring.build_choropleth_style(
                values, args.classify, class_count=class_count,
                colormap=args.colormap or "viridis", scheme=args.scheme or "equal-interval",
            )
            stops = style["vectorStyleStops"]
            if len(stops) < 2:
                raise ValueError(f"{name}: thematic styling needs at least two distinct class breaks.")
            if len(stops) < class_count:
                warnings.append(f"{name}: GeoLibre produced {len(stops)} distinct classes, fewer than the requested {class_count}.")
            authoring.apply_style(project, layer_id, style)
    authoring.fit_bounds(project, bounds)
    if bounds[2] - bounds[0] > 180:
        warnings.append("The view uses longitude extrema; data crossing the antimeridian may appear zoomed out.")
    if args.legend is not None or args.classify:
        authoring.set_map_legend(project, title=args.legend, visible=True)

    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".gisknife-map-", dir=output.parent) as staging:
        staged = authoring.save_project(Path(staging) / "project.geolibre.json", project)
        saved = authoring.load_project(staged)
        if saved != project:
            raise ValueError("Saved GeoLibre project did not round-trip unchanged.")
        summary = authoring.describe_project(saved)
        os.link(staged, output)
    return {
        "ok": True,
        "outputPath": str(output),
        "crs": "EPSG:4326",
        "featureCount": sum(layer["featureCount"] for layer in summary["layers"]),
        "bbox": bounds,
        "layerCount": summary["layerCount"],
        "layers": summary["layers"],
        "legend": "map-legend" in summary["mapControls"],
        "warnings": warnings,
    }


def main():
    parser = argparse.ArgumentParser(description="Build a local, editable GeoLibre map from WGS84 GeoJSON.")
    parser.add_argument("inputs", nargs="+", type=Path, metavar="GEOJSON", help="Input layers in bottom-to-top order")
    parser.add_argument("-o", "--output", required=True, type=Path, help="New .geolibre.json path")
    parser.add_argument("--title", help="Project name")
    parser.add_argument("--layer-name", action="append", help="Repeat once per input to override file stems")
    parser.add_argument("--classify", metavar="FIELD", help="Style a layer by a numeric property")
    parser.add_argument("--classify-layer", metavar="NAME", help="Required with --classify for multi-layer projects")
    parser.add_argument("--classes", type=int, choices=range(2, 13), help="Number of classes (default: 5)")
    parser.add_argument("--colormap", choices=sorted(VECTOR_COLOR_RAMPS), help="Color ramp (default: viridis)")
    parser.add_argument("--scheme", choices=("equal-interval", "quantile"), help="Classification scheme (default: equal-interval)")
    parser.add_argument("--legend", metavar="TITLE", help="Show a map legend with this title")
    args = parser.parse_args()
    try:
        result = map_project(args)
    except (OSError, ValueError, OverflowError, RecursionError) as error:
        print(json.dumps({"ok": False, "error": str(error)[:800]}, ensure_ascii=False), file=sys.stderr)
        return 1
    print(json.dumps(result, ensure_ascii=False, allow_nan=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
