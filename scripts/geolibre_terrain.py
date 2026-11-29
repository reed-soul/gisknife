# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["geolibre-wasm==1.9.0", "numpy==2.5.5", "rasterio==1.5.2"]
# ///

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import sys
import tempfile
import warnings
from dataclasses import dataclass
from pathlib import Path
from urllib.request import Request, urlopen

import geolibre_wasm
import numpy as np
from rasterio import Affine
from rasterio.crs import CRS
from rasterio.enums import MaskFlags
from rasterio.errors import NotGeoreferencedWarning
from rasterio.io import MemoryFile

VERSION = "1.9.0"
RUNTIME_NAME = f"geolibre-cli-v{VERSION}.wasm"
RUNTIME_URL = f"https://github.com/opengeos/geolibre-rust/releases/download/v{VERSION}/{RUNTIME_NAME}"
RUNTIME_SHA256 = "d38e63c3ee73b11e61b215d32fafe90d7b3d6929618350c91d9f88e7d3997ea4"
RUNTIME_BYTES = 23_897_618
MAX_DEM_BYTES = 128 * 1024 * 1024
MAX_DEM_CELLS = 16_000_000
TIFF_HEADERS = {b"II*\x00", b"MM\x00*", b"II+\x00", b"MM\x00+"}
TIFF_SUFFIXES = {".tif", ".tiff"}
METRE_UNITS = {"m", "metre", "metres", "meter", "meters"}
OPERATIONS = {
    "slope": ("degrees", ("--units=degrees",)),
    "aspect": ("degrees", ()),
    "hillshade": ("grayscale", ("--azimuth=315", "--altitude=30")),
}
VALUE_LIMITS = {"slope": (0, 90), "aspect": (-1, 360), "hillshade": (0, 32767)}


@dataclass(frozen=True)
class RasterCheck:
    crs: CRS
    transform: Affine
    bbox: tuple[float, float, float, float]
    shape: tuple[int, int]
    dtype: str
    nodata: float | None
    nodata_mask: np.ndarray
    unit: str | None
    value_range: tuple[float, float] | None


def read_local_file(path: Path, byte_limit: int) -> bytes:
    if not path.is_file():
        raise ValueError(f"Expected an existing local file: {path}")
    with path.open("rb") as stream:
        contents = stream.read(byte_limit + 1)
    if not contents or len(contents) > byte_limit:
        raise ValueError(f"Expected 1 to {byte_limit} bytes for {path}")
    return contents


def verify_runtime(contents: bytes) -> bytes:
    if len(contents) != RUNTIME_BYTES or hashlib.sha256(contents).hexdigest() != RUNTIME_SHA256:
        raise RuntimeError(f"GeoLibre WASM integrity check failed; use the official {RUNTIME_NAME} asset")
    return contents


def load_runtime() -> bytes:
    override = os.environ.get("GEOLIBRE_WASM")
    if override:
        return verify_runtime(read_local_file(Path(override).expanduser(), RUNTIME_BYTES))

    cache_dir = Path(os.environ.get("GISKNIFE_CACHE_DIR") or Path.home() / ".cache" / "gisknife").expanduser()
    cache = cache_dir / "geolibre" / RUNTIME_NAME
    if cache.exists() or cache.is_symlink():
        try:
            return verify_runtime(read_local_file(cache, RUNTIME_BYTES))
        except (ValueError, RuntimeError) as error:
            raise RuntimeError(f"Invalid GeoLibre runtime cache {cache}; remove it or set GEOLIBRE_WASM") from error

    request = Request(RUNTIME_URL, headers={"User-Agent": "GISKnife GeoLibre integration"})
    try:
        with urlopen(request, timeout=20) as response:
            contents = verify_runtime(response.read(RUNTIME_BYTES + 1))
    except OSError as error:
        raise RuntimeError(f"Could not download {RUNTIME_NAME}; obtain it at {RUNTIME_URL} and set GEOLIBRE_WASM") from error

    cache.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=cache.parent) as directory:
        staged = Path(directory) / RUNTIME_NAME
        staged.write_bytes(contents)
        staged.replace(cache)
    return contents


def inspect_raster(contents: bytes, operation: str | None = None) -> RasterCheck:
    if contents[:4] not in TIFF_HEADERS:
        raise ValueError("Expected a GeoTIFF raster")
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        with MemoryFile(contents) as file, file.open() as raster:
            if raster.driver != "GTiff" or raster.count != 1:
                raise ValueError("Expected a single-band GeoTIFF")
            if min(raster.shape) < 5 or raster.width * raster.height > MAX_DEM_CELLS:
                raise ValueError(f"Expected at least 5x5 pixels and at most {MAX_DEM_CELLS:,} cells")
            if np.dtype(raster.dtypes[0]).kind not in "iuf":
                raise ValueError("Expected real numeric elevations")
            crs = raster.crs
            if crs is None or not crs.is_projected or not math.isclose(crs.linear_units_factor[1], 1):
                raise ValueError("Use a GeoTIFF with an embedded projected CRS in metres, such as local UTM")
            if crs.to_epsg() == 3857:
                raise ValueError("Web Mercator distorts distances; reproject the DEM to a local metric CRS")
            transform = raster.transform
            bbox = tuple(raster.bounds)
            if not all(math.isfinite(value) for value in (*transform, *bbox)) or (
                transform.is_identity or transform.b != 0 or transform.d != 0
                or transform.a <= 0 or transform.e >= 0 or not math.isclose(transform.a, -transform.e)
                or raster.tags().get("AREA_OR_POINT") == "Point"
            ):
                raise ValueError("Use a georeferenced, north-up DEM with square PixelIsArea cells")
            if raster.scales != (1.0,) or raster.offsets != (0.0,):
                raise ValueError("Apply any band scale and offset to the elevations before running terrain analysis")
            if set(raster.mask_flag_enums[0]) - {MaskFlags.all_valid, MaskFlags.nodata}:
                raise ValueError("Convert the raster mask to a finite GeoTIFF NoData value first")
            nodata = raster.nodata
            if nodata is not None and not math.isfinite(nodata):
                raise ValueError("Use a finite NoData value, not NaN or infinity")
            pixels = raster.read(1)
            if not np.isfinite(pixels).all():
                raise ValueError("Raster contains NaN or infinite elevation values")
            nodata_mask = pixels == nodata if nodata is not None else np.zeros(raster.shape, dtype=bool)
            if nodata_mask.all():
                raise ValueError("Raster has no valid pixels")
            value_range = None
            if operation is not None:
                valid_pixels = pixels[~nodata_mask]
                value_range = float(valid_pixels.min()), float(valid_pixels.max())
                lower, upper = VALUE_LIMITS[operation]
                if not lower <= value_range[0] <= value_range[1] <= upper or (
                    operation == "aspect" and np.any((valid_pixels < 0) & (valid_pixels != -1))
                ):
                    raise RuntimeError(f"GeoLibre returned pixel values outside the {operation} range")
            return RasterCheck(
                crs, transform, bbox, raster.shape, raster.dtypes[0], nodata, nodata_mask, raster.units[0], value_range
            )


def reject_raster_sidecars(path: Path) -> None:
    for suffix in (".msk", ".aux.xml"):
        sidecar = path.with_name(path.name + suffix)
        if sidecar.exists() or sidecar.is_symlink():
            raise ValueError(f"Convert {sidecar.name} to embedded GeoTIFF metadata or a finite NoData value first")


def run_terrain(operation: str, input_path: Path, output_path: Path, *, z_factor: float | None = None) -> dict:
    if operation not in OPERATIONS:
        raise ValueError("Choose slope, aspect, or hillshade")
    if z_factor is not None and (not math.isfinite(z_factor) or z_factor <= 0):
        raise ValueError("z-factor must be a finite positive number")
    source = Path(input_path).expanduser()
    target = Path(output_path).expanduser()
    if source.suffix.lower() not in TIFF_SUFFIXES or target.suffix.lower() not in TIFF_SUFFIXES:
        raise ValueError("Input and output must be local .tif or .tiff paths")
    source = source.parent.resolve(strict=True) / source.name
    target = target.parent.resolve() / target.name
    if target.exists() or target.is_symlink():
        raise FileExistsError(f"Output already exists: {target}")
    reject_raster_sidecars(source)
    reject_raster_sidecars(source.resolve(strict=True))
    reject_raster_sidecars(target)

    contents = read_local_file(source, MAX_DEM_BYTES)
    dem = inspect_raster(contents)
    notices = []
    elevation_unit = (dem.unit or "").strip().lower()
    if z_factor is None and elevation_unit not in METRE_UNITS:
        if elevation_unit:
            raise ValueError(f"DEM elevations are tagged {dem.unit}; specify the conversion to metres with --z-factor")
        notices.append({"code": "ELEVATION_UNITS_ASSUMED_METRES", "message": "DEM has no elevation unit tag; assumed metres. Use --z-factor if different."})
    factor = z_factor if z_factor is not None else 1.0
    units, tool_args = OPERATIONS[operation]
    with tempfile.TemporaryDirectory(prefix="gisknife-geolibre-") as directory:
        runtime = Path(directory) / RUNTIME_NAME
        runtime.write_bytes(load_runtime())
        result = geolibre_wasm.run_tool(
            operation,
            args=["--input=/work/dem.tif", "--output=/work/result.tif", f"--z_factor={factor}", *tool_args],
            input={"dem.tif": contents},
            wasm_path=runtime,
        )
    if result.exit_code != 0 or not result.files.get("result.tif"):
        detail = " ".join(result.stdout)[-500:]
        raise RuntimeError(f"GeoLibre {operation} failed (exit {result.exit_code}): {detail or 'missing GeoTIFF output'}")

    output = result.files["result.tif"]
    product = inspect_raster(output, operation)
    if product.crs != dem.crs or product.shape != dem.shape or not np.array_equal(product.nodata_mask, dem.nodata_mask):
        raise RuntimeError("GeoLibre output changed the CRS, dimensions or NoData mask; no output written")
    if not product.transform.almost_equals(dem.transform, precision=min(1e-6, dem.transform.a * 1e-6)):
        raise RuntimeError("GeoLibre output changed the pixel grid; no output written")

    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".gisknife-terrain-", dir=target.parent) as directory:
        with tempfile.NamedTemporaryFile("wb", dir=directory, delete=False) as stream:
            stream.write(output)
        os.link(stream.name, target)
    return {
        "ok": True,
        "status": "completed",
        "command": f"geolibre terrain {operation}",
        "engine": "geolibre-wasm",
        "engineVersion": VERSION,
        "operation": operation,
        "inputPath": str(source),
        "outputPath": str(target),
        "crs": product.crs.to_string(),
        "bbox": product.bbox,
        "width": product.shape[1],
        "height": product.shape[0],
        "bandCount": 1,
        "dtypes": [product.dtype],
        "nodata": product.nodata,
        "units": units,
        "validCellCount": int(product.nodata_mask.size - np.count_nonzero(product.nodata_mask)),
        "valueRange": product.value_range,
        "zFactor": factor,
        "warnings": notices,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Run local GeoTIFF terrain tools with GeoLibre WASM")
    parser.add_argument("operation", choices=OPERATIONS)
    parser.add_argument("input_path", metavar="input", type=Path)
    parser.add_argument("-o", "--output", dest="output_path", required=True, type=Path)
    parser.add_argument("--z-factor", type=float, help="Multiplier to convert elevation units to metres")
    args = parser.parse_args()
    try:
        response = run_terrain(args.operation, args.input_path, args.output_path, z_factor=args.z_factor)
        print(json.dumps(response, ensure_ascii=False, allow_nan=False, separators=(",", ":")))
    except Exception as error:
        print(json.dumps({"ok": False, "error": str(error)[:1000]}, ensure_ascii=False, separators=(",", ":")), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
