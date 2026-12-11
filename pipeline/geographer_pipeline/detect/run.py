"""The detect stage for one analysis area: pick images, fetch them, detect, crop.

Every step skips work already in the cache, so an interrupted run picks up
where it stopped.
"""

import math
import random
import shutil
from collections import defaultdict
from itertools import pairwise
from pathlib import Path
from statistics import median

from PIL import Image

from geographer_pipeline.cache import (
    area_images,
    replace_category,
    save_detections,
)
from geographer_pipeline.detect.brightness import is_dark
from geographer_pipeline.detect.crop import CROPS_DIR, crop_path, save_crop
from geographer_pipeline.detect.mapillary import fetch_mapillary_detections
from geographer_pipeline.detect.merge import merge_detections
from geographer_pipeline.geocode import geocode_images
from geographer_pipeline.mapillary.download import RAW_DIR, download_images, raw_path
from geographer_pipeline.mapillary.images import cache_images
from geographer_pipeline.mapillary.tiles import (
    ZOOM,
    decode_image_points,
    sign_points,
    tiles_for_bbox,
)

# Consecutive images taken from each sequence.
RUN_LENGTH = 40
# Slower than this is a walk or a bicycle ride, in metres per second (25 km/h).
DRIVING_SPEED = 7
# The side of a grid cell in degrees, about 55 m. A photo counts as passing a
# sign from the same cell or a neighbouring one.
SIGN_CELL = 0.0005


def typical_speed(run: list) -> float:
    # The median over the run's steps, so a red light or a GPS jump hardly counts.
    speeds = []
    for a, b in pairwise(run):
        seconds = (b.captured_at - a.captured_at) / 1000
        if seconds > 0:
            east = (b.lon - a.lon) * math.cos(math.radians(a.lat))
            metres = math.hypot(east, b.lat - a.lat) * 111_320
            speeds.append(metres / seconds)
    if not speeds:
        return 0
    return median(speeds)


def grid_cell(lon: float, lat: float) -> tuple[int, int]:
    return math.floor(lon / SIGN_CELL), math.floor(lat / SIGN_CELL)


def cells_around(signs: list[tuple]) -> set[tuple[int, int]]:
    cells = set()
    for lon, lat in signs:
        x, y = grid_cell(lon, lat)
        cells.update((x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1))
    return cells


def stretch_past_sign(run: list, cells: set) -> list:
    # The run's photos around the first sign it passes, or none.
    for index, point in enumerate(run):
        if grid_cell(point.lon, point.lat) in cells:
            return run[max(0, index - RUN_LENGTH // 2) :]
    return []


def pick_images(client, points, area, signs=(), seed: int = 0) -> list[str]:
    # Runs of consecutive images rather than a scatter, so walking along a road
    # in the viewer keeps finding analysed images. Panoramas are left out for
    # now: crops from them are distorted.
    west, south, east, north = area.bbox
    by_sequence = defaultdict(list)
    for point in points:
        inside = west <= point.lon <= east and south <= point.lat <= north
        if inside and not point.is_pano:
            by_sequence[point.sequence].append(point)
    cells = cells_around(signs)
    sequences = sorted(by_sequence)
    random.Random(seed).shuffle(sequences)
    chosen = []
    for sequence in sequences:
        run = sorted(by_sequence[sequence], key=lambda point: point.captured_at)
        if area.drives_only and typical_speed(run) < DRIVING_SPEED:
            continue
        if area.near:
            run = stretch_past_sign(run, cells)
        if not run:
            continue
        room = area.limit - len(chosen)
        run = run[: min(RUN_LENGTH, room)]
        # One photo from the middle speaks for the run.
        if is_dark(client, run[len(run) // 2].id):
            continue
        chosen.extend(point.id for point in run)
        if len(chosen) >= area.limit:
            break
    return chosen


def area_points(client, area) -> list:
    points = []
    for x, y in tiles_for_bbox(area.bbox):
        points.extend(decode_image_points(client.tile(ZOOM, x, y), ZOOM, x, y))
    return points


def area_signs(client, area, classes: dict[str, str]) -> list[tuple]:
    if area.near is None:
        return []
    values = {value for value, category in classes.items() if category == area.near}
    return sign_points(client, area.bbox, values)


def detect_area(
    client,
    db,
    area,
    owl,
    classes: dict[str, str],
    raw_dir: Path = RAW_DIR,
    crops_dir: Path = CROPS_DIR,
    redo: bool = False,
) -> int:
    points = area_points(client, area)
    ids = pick_images(client, points, area, area_signs(client, area, classes))
    print(f"{area.name}: {len(points)} images in the area, {len(ids)} picked")
    cache_images(client, db, ids, area.name)
    download_images(client, ids, raw_dir)
    geocode_images(db, area.name)
    # redo reruns the detectors on everything, e.g. after changing prompts.
    pending = [row for row in area_images(db, area.name) if redo or not row["detected"]]
    for number, row in enumerate(pending, 1):
        image = Image.open(raw_path(row["id"], raw_dir)).convert("RGB")
        mapillary = fetch_mapillary_detections(client, row["id"], classes)
        found = merge_detections(mapillary, owl.detect(image))
        named = [(f"d{index}", detection) for index, detection in enumerate(found, 1)]
        shutil.rmtree(crops_dir / row["id"], ignore_errors=True)
        for detection_id, detection in named:
            save_crop(
                image, detection.box, crop_path(row["id"], detection_id, crops_dir)
            )
        save_detections(db, row["id"], named)
        print(f"  {number}/{len(pending)} {row['id']}: {len(found)} objects")
    return len(pending)


def detect_category(
    client,
    db,
    area,
    category: str,
    classes: dict[str, str],
    raw_dir: Path = RAW_DIR,
    crops_dir: Path = CROPS_DIR,
    owl=None,
) -> int:
    """Adds one category to photos that are already analysed.

    owl, if given, is a detector that knows only this category's prompts.
    """
    values = {value: name for value, name in classes.items() if name == category}
    total = 0
    for row in area_images(db, area.name):
        if not row["detected"]:
            continue
        found = []
        if values:
            found = fetch_mapillary_detections(client, row["id"], values)
        image = Image.open(raw_path(row["id"], raw_dir)).convert("RGB")
        if owl:
            found = merge_detections(found, owl.detect(image))
        named = replace_category(db, row["id"], category, found)
        if named:
            for detection_id, detection in named:
                path = crop_path(row["id"], detection_id, crops_dir)
                save_crop(image, detection.box, path)
        total += len(named)
    return total
