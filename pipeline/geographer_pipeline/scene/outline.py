"""Outlines for scene clues: which of the road's painted lines the clue is about.

Mapillary traces every painted line it sees. A clue names the kinds of line it
means and how to pick the right one, as `outline` in its YAML file.
"""

import numpy as np
from PIL import Image, ImageDraw

from geographer_pipeline.cache import save_scene_region, unoutlined_scenes
from geographer_pipeline.detect.geometry import Detection, polygon_area, polygon_box
from geographer_pipeline.detect.mapillary import fetch_mapillary_detections
from geographer_pipeline.mapillary.download import RAW_DIR, raw_path

# Smaller pieces than this share of the photo are bits of paint, not a line.
MIN_AREA = 0.002
# A picked line must span this much of the photo's height.
MIN_HEIGHT = 0.2
# How far red and green must stand above blue, out of 255, to call paint yellow.
MIN_YELLOW = 25


def yellowness(photo: Image.Image, line: Detection) -> float:
    # How yellow the photo is inside the outline, on average.
    size = photo.size
    mask = Image.new("L", size)
    points = [(x * size[0], y * size[1]) for x, y in line.polygon]
    ImageDraw.Draw(mask).polygon(points, fill=255)
    inside = np.asarray(photo, dtype=np.float32)[np.asarray(mask) > 0]
    if not len(inside):
        return 0.0
    red, green, blue = inside.mean(axis=0)
    return float((red + green) / 2 - blue)


def pick_line(lines: list[Detection], pick: str, photo: Image.Image):
    """The line the clue is about, or None if no line clearly is."""
    lines = [line for line in lines if polygon_area(line.polygon) >= MIN_AREA]
    if not lines:
        return None
    if pick == "yellowest":
        line = max(lines, key=lambda line: yellowness(photo, line))
        if yellowness(photo, line) < MIN_YELLOW:
            return None
    elif pick == "rightmost":
        line = max(lines, key=lambda line: polygon_box(line.polygon)[2])
    else:
        line = max(lines, key=lambda line: polygon_area(line.polygon))
    # A line can come in pieces. A short one would point at a scrap of it, and the
    # next best could be a different line, so then nothing is outlined.
    _, top, _, bottom = polygon_box(line.polygon)
    if bottom - top < MIN_HEIGHT:
        return None
    return line


def outline_scenes(db, area: str, client, clues: dict, raw_dir=RAW_DIR) -> int:
    count = 0
    for row in unoutlined_scenes(db, area):
        wanted = clues[row["clue"]].get("outline")
        path = raw_path(row["image_id"], raw_dir)
        if not wanted or not path.exists():
            continue
        classes = dict.fromkeys(wanted["lines"], row["category"])
        lines = fetch_mapillary_detections(client, row["image_id"], classes)
        # A small copy is enough to judge a colour by.
        photo = Image.open(path).convert("RGB")
        photo.thumbnail((1024, 1024))
        line = pick_line(lines, wanted["pick"], photo)
        if line:
            save_scene_region(db, row["image_id"], row["category"], line.shape())
            count += 1
    return count
