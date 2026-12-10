import io

from PIL import Image
from test_mapillary_images import FakeClient

from geographer_pipeline.cache import area_images, connect, forget_sequences
from geographer_pipeline.detect.brightness import dark_sequences, is_dark
from geographer_pipeline.mapillary.images import cache_images


class Thumbnails:
    def __init__(self, dark):
        self.dark = dark

    def graph(self, image_id, fields):
        return {"thumb_256_url": image_id}

    def download(self, url):
        colour = "white"
        if url in self.dark:
            colour = "black"
        out = io.BytesIO()
        Image.new("L", (8, 8), colour).save(out, "PNG")
        return out.getvalue()


def test_tells_night_photos_from_day_ones():
    client = Thumbnails({"2"})
    assert is_dark(client, "2")
    assert not is_dark(client, "1")


def test_finds_and_forgets_night_drives(tmp_path):
    db = connect(tmp_path / "cache.sqlite")
    cache_images(FakeClient(), db, ["1", "2", "3"], "area")
    db.execute("UPDATE images SET sequence = 'night' WHERE id IN ('2', '3')")
    # Only the middle photo of each drive is looked at.
    dark = dark_sequences(Thumbnails({"3"}), area_images(db, "area"))
    assert dark == ["night"]
    assert forget_sequences(db, dark) == 2
    assert [row["id"] for row in area_images(db, "area")] == ["1"]
