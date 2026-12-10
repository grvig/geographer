import numpy as np
from PIL import Image
from test_mapillary_images import FakeClient

from geographer_pipeline.cache import connect, image_scenes
from geographer_pipeline.mapillary.download import raw_path
from geographer_pipeline.mapillary.images import cache_images
from geographer_pipeline.match.references import Candidate
from geographer_pipeline.match.settings import Settings
from geographer_pipeline.scene.match import match_scenes

# Visual only, so descriptions don't matter.
SETTINGS = Settings("m", "p", 1.0, 0.02, 0.5, 0.5, 0.1)


class RedLevel:
    name = "red/1"

    def embed_images(self, images):
        # How red the top left of each image is, as a unit vector.
        vectors = np.array([[image.getpixel((0, 0))[0], 255.0] for image in images])
        return vectors / np.linalg.norm(vectors, axis=1, keepdims=True)


def photo(path, ground):
    # Sky on top, so only a crop of the ground shows the ground's colour.
    image = Image.new("RGB", (40, 100), "blue")
    image.paste(Image.new("RGB", (40, 50), ground), (0, 50))
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)


def test_matches_the_ground_of_each_photo(tmp_path):
    db = connect(tmp_path / "cache.sqlite")
    cache_images(FakeClient(), db, ["1", "2", "3"], "a")
    photo(raw_path("1", tmp_path), "yellow")
    photo(raw_path("2", tmp_path), "black")
    yellow = np.array([[0.7071, 0.7071]], dtype=np.float32)
    texts = np.zeros((1, 2), dtype=np.float32)
    candidates = {
        "road-line": [
            # Black ground looks like "none of these".
            Candidate(None, np.array([[0.0, 1.0]], dtype=np.float32), texts),
            Candidate("us-yellow", yellow, texts),
        ]
    }
    found = match_scenes(
        db, "a", RedLevel(), candidates, ["road-line"], SETTINGS, tmp_path
    )
    assert found == 1
    rows = image_scenes(db, "1")
    assert [(row["category"], row["clue"]) for row in rows] == [
        ("road-line", "us-yellow")
    ]
    # Photo 3 was never downloaded, so it is skipped rather than failing.
    assert image_scenes(db, "2") == []
