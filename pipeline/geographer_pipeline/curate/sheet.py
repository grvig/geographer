"""A contact sheet of every object matched to one clue.

Look at it after adding a reference photo: one poor photo can pull in dozens of
wrong objects before any of them reach the site.
"""

from PIL import Image, ImageDraw

from geographer_pipeline.detect.crop import CROPS_DIR, crop_path
from geographer_pipeline.mapillary.download import RAW_DIR, raw_path
from geographer_pipeline.scene.match import ground_of

TILE = 160
COLUMNS = 8


def clue_matches(db, clue_id: str) -> list:
    # A scene clue is matched to whole photos, which have no detection id.
    return db.execute(
        "SELECT m.image_id, m.detection_id, m.confidence, i.area FROM matches m"
        " JOIN images i ON i.id = m.image_id WHERE m.clue = ?"
        " UNION ALL SELECT s.image_id, NULL, s.confidence, i.area FROM scenes s"
        " JOIN images i ON i.id = s.image_id WHERE s.clue = ?"
        " ORDER BY 3, 1",
        (clue_id, clue_id),
    ).fetchall()


def tile_image(row, crops_dir, raw_dir):
    if row["detection_id"] is None:
        photo = raw_path(row["image_id"], raw_dir)
        if photo.exists():
            return ground_of(Image.open(photo).convert("RGB"))
        return None
    path = crop_path(row["image_id"], row["detection_id"], crops_dir)
    if path.exists():
        return Image.open(path).convert("RGB")
    return None


def draw_sheet(rows, labels: dict, crops_dir=CROPS_DIR, raw_dir=RAW_DIR) -> Image.Image:
    lines = max(1, -(-len(rows) // COLUMNS))
    sheet = Image.new("RGB", (COLUMNS * TILE, lines * (TILE + 16)), "white")
    pen = ImageDraw.Draw(sheet)
    for number, row in enumerate(rows):
        x = number % COLUMNS * TILE
        y = number // COLUMNS * (TILE + 16)
        crop = tile_image(row, crops_dir, raw_dir)
        if crop:
            # Enlarged as well as shrunk, so small far-off objects can be judged.
            scale = TILE / max(crop.size)
            crop = crop.resize((round(crop.width * scale), round(crop.height * scale)))
            sheet.paste(crop, (x, y))
        text = f"{row['area']} {row['confidence']:.2f}"
        # How a person labelled it, such as "unknown" for a match that was wrong.
        label = labels.get((row["image_id"], row["detection_id"]))
        if label:
            text += f" {label['action']}"
        pen.text((x + 2, y + TILE + 2), text, fill="black")
    return sheet
