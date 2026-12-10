"""A contact sheet of every object matched to one clue.

Look at it after adding a reference photo: one poor photo can pull in dozens of
wrong objects before any of them reach the site.
"""

from PIL import Image, ImageDraw

from geographer_pipeline.detect.crop import CROPS_DIR, crop_path

TILE = 160
COLUMNS = 8


def clue_matches(db, clue_id: str) -> list:
    return db.execute(
        "SELECT m.image_id, m.detection_id, m.confidence, i.area FROM matches m"
        " JOIN images i ON i.id = m.image_id WHERE m.clue = ?"
        " ORDER BY m.confidence, m.image_id",
        (clue_id,),
    ).fetchall()


def draw_sheet(rows, labels: dict, crops_dir=CROPS_DIR) -> Image.Image:
    lines = max(1, -(-len(rows) // COLUMNS))
    sheet = Image.new("RGB", (COLUMNS * TILE, lines * (TILE + 16)), "white")
    pen = ImageDraw.Draw(sheet)
    for number, row in enumerate(rows):
        x = number % COLUMNS * TILE
        y = number // COLUMNS * (TILE + 16)
        path = crop_path(row["image_id"], row["detection_id"], crops_dir)
        if path.exists():
            crop = Image.open(path).convert("RGB")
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
