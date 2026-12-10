"""Whether a photo was taken in the dark.

Night drives show headlights and little else. The capture time can't tell: many
cameras store local time as if it were UTC, so a sunny drive looks like a night one.
"""

import io

from PIL import Image, ImageStat

# Mean brightness, 0-255. Of 91 drives looked at, the three taken at night had
# 45 to 64 and the gloomiest daytime one 80.
DARK = 70


def is_dark(client, image_id: str) -> bool:
    url = client.graph(image_id, ["thumb_256_url"])["thumb_256_url"]
    image = Image.open(io.BytesIO(client.download(url))).convert("L")
    return ImageStat.Stat(image).mean[0] < DARK


def dark_sequences(client, images) -> list[str]:
    """Sequences among cached images whose middle photo is dark."""
    runs = {}
    for image in images:
        runs.setdefault(image["sequence"], []).append(image["id"])
    return [
        sequence
        for sequence, ids in runs.items()
        if is_dark(client, ids[len(ids) // 2])
    ]
