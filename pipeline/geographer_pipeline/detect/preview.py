"""Shows the kind of photo an analysis area would use, before detection runs.

A town's coverage can be nearly all bypass or all city centre, which photo counts
don't reveal. This draws one photo from each drive the detect stage would pick.
"""

import io

from PIL import Image, ImageDraw

from geographer_pipeline.content.refs import capture_day
from geographer_pipeline.detect.run import area_points, area_signs, pick_images
from geographer_pipeline.mapillary.images import fetch_images

COLUMNS = 3
WIDTH = 480
HEIGHT = 390


def preview_area(
    client, area, classes: dict[str, str]
) -> tuple[Image.Image, list[str]]:
    points = area_points(client, area)
    signs = area_signs(client, area, classes)
    picked = set(pick_images(client, points, area, signs))
    runs = {}
    for point in sorted(points, key=lambda point: point.captured_at):
        if point.id in picked:
            runs.setdefault(point.sequence, []).append(point.id)
    # The middle photo of each run stands for it.
    counts = {ids[len(ids) // 2]: len(ids) for ids in runs.values()}
    photos = sorted(fetch_images(client, list(counts)), key=lambda p: -counts[p.id])
    rows = -(-len(photos) // COLUMNS)
    sheet = Image.new("RGB", (COLUMNS * WIDTH, max(rows, 1) * HEIGHT), "white")
    draw = ImageDraw.Draw(sheet)
    lines = [f"{area.name}: {len(points)} images nearby, {len(picked)} picked"]
    for index, photo in enumerate(photos):
        left = index % COLUMNS * WIDTH
        top = index // COLUMNS * HEIGHT
        image = Image.open(io.BytesIO(client.download(photo.thumb_url)))
        image.thumbnail((WIDTH - 10, HEIGHT - 30))
        sheet.paste(image, (left, top + 20))
        day = capture_day({"captured_at": photo.captured_at})
        line = f"{counts[photo.id]} photos, {day}, {photo.id}"
        draw.text((left + 4, top + 4), line, fill="black")
        lines.append(f"  {line}")
    return sheet, lines
