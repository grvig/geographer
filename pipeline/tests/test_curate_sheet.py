from PIL import Image
from test_mapillary_images import FakeClient

from geographer_pipeline.cache import (
    connect,
    save_detections,
    save_matches,
    save_scenes,
)
from geographer_pipeline.curate.sheet import clue_matches, draw_sheet
from geographer_pipeline.detect.crop import crop_path
from geographer_pipeline.detect.geometry import Detection
from geographer_pipeline.mapillary.images import cache_images


def test_draws_each_match_of_one_clue(tmp_path):
    db = connect(tmp_path / "cache.sqlite")
    cache_images(FakeClient(), db, ["1"], "a")
    pole = Detection("utility-pole", "owl", (0.1, 0.1, 0.2, 0.5), 0.5)
    save_detections(db, "1", [("d1", pole), ("d2", pole), ("d3", pole)])
    rows = [
        ("1", "d1", "us-x", 0.95, "[]", 1),
        ("1", "d2", "us-x", 0.91, "[]", 1),
        ("1", "d3", "fr-y", 0.99, "[]", 0),
    ]
    save_matches(db, "a", rows)
    path = crop_path("1", "d1", tmp_path)
    path.parent.mkdir(parents=True)
    Image.new("RGB", (40, 200), "red").save(path)
    matches = clue_matches(db, "us-x")
    assert [row["detection_id"] for row in matches] == ["d2", "d1"]
    sheet = draw_sheet(matches, {("1", "d1"): {"action": "accept"}}, tmp_path)
    assert sheet.size == (1280, 176)
    # The crop that exists is pasted in its place; the missing one stays blank.
    assert sheet.getpixel((160 + 10, 50)) == (254, 0, 0)
    assert sheet.getpixel((10, 50)) == (255, 255, 255)


def test_shows_the_ground_of_photos_with_a_scene_clue(tmp_path):
    db = connect(tmp_path / "cache.sqlite")
    cache_images(FakeClient(), db, ["1", "2"], "a")
    save_scenes(db, "a", [("1", "road-line", "us-line", 0.9)])
    raw = tmp_path / "raw"
    raw.mkdir()
    Image.new("RGB", (100, 100), "blue").save(raw / "1.jpg")
    [row] = clue_matches(db, "us-line")
    assert (row["image_id"], row["detection_id"]) == ("1", None)
    sheet = draw_sheet([row], {}, tmp_path, raw)
    assert sheet.getpixel((10, 10))[2] > 200
