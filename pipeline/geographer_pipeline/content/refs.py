"""Turns a detection crop into a reference photo for a clue.

The crop is copied to content/refs/<clue id>/NN.jpg and listed in the clue's
YAML file, with what attribution needs: the Mapillary image, creator and date.
The YAML is edited as text so its comments and layout survive.
"""

import json
import shutil
from datetime import UTC, datetime
from pathlib import Path

from PIL import Image

from geographer_pipeline.content.validate import CONTENT_DIR
from geographer_pipeline.detect.crop import CROPS_DIR, crop_path
from geographer_pipeline.export.index import write_text
from geographer_pipeline.mapillary.download import RAW_DIR, raw_path
from geographer_pipeline.match.embed import view_of
from geographer_pipeline.scene.match import ground_of

# Whole-width photos would weigh 400 kB each on a clue's page.
SCENE_WIDTH = 960


def capture_day(image) -> str:
    return datetime.fromtimestamp(image["captured_at"] / 1000, UTC).date().isoformat()


def reference_lines(file: str, image) -> list[str]:
    return [
        f"  - file: {file}",
        f'    mapillary_image_id: "{image["id"]}"',
        # JSON strings are valid YAML, and escape any odd characters in names.
        f"    creator: {json.dumps(image['creator'])}",
        f'    captured_at: "{capture_day(image)}"',
    ]


def insert_reference(text: str, lines: list[str]) -> str:
    rows = text.splitlines()
    if "references:" in rows:
        # After the last line of the existing list.
        end = rows.index("references:") + 1
        while end < len(rows) and rows[end].startswith(" "):
            end += 1
        rows[end:end] = lines
    else:
        before = len(rows)
        for key in ["sources:", "status:"]:
            if key in rows:
                before = min(before, rows.index(key))
        rows[before:before] = ["references:", *lines]
    return "\n".join(rows) + "\n"


def add_reference(
    db,
    clue_id: str,
    image_id: str,
    detection_id: str | None,
    content_dir: Path = CONTENT_DIR,
    crops_dir: Path = CROPS_DIR,
    view: str | None = None,
    raw_dir: Path = RAW_DIR,
) -> str:
    matches = list((content_dir / "clues").glob(f"*/{clue_id}.yaml"))
    if not matches:
        raise ValueError(f"No clue called {clue_id}")
    # A scene clue's photo is the ground of the whole photo, as scenes are matched.
    crop = raw_path(image_id, raw_dir)
    if detection_id:
        crop = crop_path(image_id, detection_id, crops_dir)
    image = db.execute("SELECT * FROM images WHERE id = ?", (image_id,)).fetchone()
    if image is None or not crop.exists():
        raise ValueError(f"No crop for {image_id} {detection_id}; run detect first")
    text = matches[0].read_text(encoding="utf-8")
    if f'mapillary_image_id: "{image_id}"' in text:
        raise ValueError(f"{clue_id} already has a reference from image {image_id}")
    folder = content_dir / "refs" / clue_id
    folder.mkdir(parents=True, exist_ok=True)
    number = len(list(folder.glob("*.jpg"))) + 1
    file = f"{clue_id}/{number:02d}.jpg"
    if not detection_id:
        part = ground_of(Image.open(crop).convert("RGB"))
        part.thumbnail((SCENE_WIDTH, SCENE_WIDTH))
        part.save(content_dir / "refs" / file, quality=92)
    elif view:
        # Only the part that shows the clue, such as the stripes on a pole's foot.
        part = view_of(Image.open(crop), view)
        part.save(content_dir / "refs" / file, quality=92)
    else:
        shutil.copyfile(crop, content_dir / "refs" / file)
    new_text = insert_reference(text, reference_lines(file, image))
    write_text(matches[0], new_text)
    return file
