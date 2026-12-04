"""Embeds every detection crop of an area that doesn't have a vector yet."""

from collections import defaultdict
from pathlib import Path

from PIL import Image

from geographer_pipeline.cache import save_embeddings, unembedded_detections
from geographer_pipeline.detect.crop import CROPS_DIR, crop_path

# Crops opened at once; keeps memory flat on large areas.
CHUNK = 128
# Parts of a crop that are also matched on their own. A pole's clue is often in
# its head or at its foot, which are only a sliver of a crop of the whole pole.
VIEWS = {"top": (0.0, 0.35), "bottom": (0.65, 1.0)}


def embed_area(db, area: str, embedder, crops_dir: Path = CROPS_DIR) -> int:
    rows = unembedded_detections(db, area, embedder.name)
    for start in range(0, len(rows), CHUNK):
        keys = [(row["image_id"], row["id"]) for row in rows[start : start + CHUNK]]
        images = [Image.open(crop_path(*key, crops_dir)) for key in keys]
        save_embeddings(db, keys, embedder.name, embedder.embed_images(images))
    return len(rows)


def embed_views(rows, views: dict, embedder, crops_dir: Path = CROPS_DIR) -> dict:
    # rows: detections with image_id, id and category. views: category -> view
    # names. Not cached: only a few categories use views, and CLIP is quick.
    wanted = [(row, view) for row in rows for view in views.get(row["category"], [])]
    found = defaultdict(list)
    for start in range(0, len(wanted), CHUNK):
        chunk = wanted[start : start + CHUNK]
        images = []
        for row, view in chunk:
            image = Image.open(crop_path(row["image_id"], row["id"], crops_dir))
            top, bottom = VIEWS[view]
            box = (
                0,
                round(image.height * top),
                image.width,
                round(image.height * bottom),
            )
            images.append(image.crop(box))
        for (row, _), vector in zip(chunk, embedder.embed_images(images), strict=True):
            found[(row["image_id"], row["id"])].append(vector)
    return found
