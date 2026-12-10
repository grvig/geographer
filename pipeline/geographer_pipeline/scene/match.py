"""Scene clues: what the whole photo shows rather than one object in it.

The lower part of every analysed photo, where the road, its lines and verges are,
is matched against each scene category's clues the same way an object crop is.
"""

from pathlib import Path

from PIL import Image

from geographer_pipeline.cache import area_images, save_scenes
from geographer_pipeline.mapillary.download import RAW_DIR, raw_path
from geographer_pipeline.match.run import best_scores
from geographer_pipeline.match.score import decide

# The rows of the photo that are kept, top to bottom: below the horizon.
GROUND = (0.55, 1.0)
# Photos opened at once.
CHUNK = 64


def ground_of(image):
    top, bottom = GROUND
    rows = (round(image.height * top), round(image.height * bottom))
    return image.crop((0, rows[0], image.width, rows[1]))


def match_scenes(
    db,
    area: str,
    embedder,
    candidates: dict,
    scene_ids: list[str],
    settings,
    raw_dir: Path = RAW_DIR,
) -> int:
    images = area_images(db, area)
    # Photos that detect has not downloaded yet are skipped.
    images = [image for image in images if raw_path(image["id"], raw_dir).exists()]
    rows = []
    for start in range(0, len(images), CHUNK):
        chunk = images[start : start + CHUNK]
        grounds = []
        for image in chunk:
            photo = Image.open(raw_path(image["id"], raw_dir)).convert("RGB")
            grounds.append(ground_of(photo))
        vectors = embedder.embed_images(grounds)
        for image, vector in zip(chunk, vectors, strict=True):
            for category in scene_ids:
                options = candidates[category]
                scores = best_scores([vector], options, settings)
                match = decide(options, scores, settings)
                if match.clue:
                    rows.append((image["id"], category, match.clue, match.confidence))
    save_scenes(db, area, rows)
    return len(rows)
