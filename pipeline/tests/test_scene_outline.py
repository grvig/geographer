import base64

import mapbox_vector_tile
from PIL import Image, ImageDraw
from test_mapillary_images import FakeClient

from geographer_pipeline.cache import connect, image_scenes, save_scenes
from geographer_pipeline.detect.geometry import Detection, polygon_box
from geographer_pipeline.mapillary.download import raw_path
from geographer_pipeline.mapillary.images import cache_images
from geographer_pipeline.scene.outline import outline_scenes, pick_line

SOLID = "marking--continuous--solid"


def strip(left, right, top=0.5, bottom=1.0):
    return [(left, top), (right, top), (right, bottom), (left, bottom)]


def line(left, right, top=0.5):
    points = strip(left, right, top)
    return Detection("road-line", "mapillary", polygon_box(points), 1.0, points)


def road():
    # A yellow line down the middle of a grey road and a white one on its right.
    photo = Image.new("RGB", (100, 100), "gray")
    draw = ImageDraw.Draw(photo)
    draw.rectangle((40, 50, 45, 100), fill="gold")
    draw.rectangle((80, 50, 90, 100), fill="white")
    return photo


CENTRE = line(0.4, 0.45)
EDGE = line(0.8, 0.9)


def test_picks_the_line_the_clue_is_about():
    lines = [CENTRE, EDGE]
    assert pick_line(lines, "yellowest", road()) is CENTRE
    assert pick_line(lines, "rightmost", road()) is EDGE
    assert pick_line(lines, "largest", road()) is EDGE


def test_picks_nothing_rather_than_a_wrong_line():
    assert pick_line([], "largest", road()) is None
    # No line is yellow.
    assert pick_line([EDGE], "yellowest", road()) is None
    # The rightmost is a short scrap, not to be swapped for the centre line.
    scrap = line(0.9, 0.95, top=0.9)
    assert pick_line([CENTRE, scrap], "rightmost", road()) is None


class LineClient(FakeClient):
    # Mapillary's answer for a photo with both lines traced.
    def graph(self, path, fields, **params):
        if not path.endswith("/detections"):
            return super().graph(path, fields, **params)
        data = []
        for left, right in [(40, 45), (80, 90)]:
            shape = f"POLYGON(({left} 50,{right} 50,{right} 99,{left} 99,{left} 50))"
            layer = {"name": "x", "features": [{"geometry": shape, "properties": {}}]}
            tile = mapbox_vector_tile.encode(
                layer, default_options={"extents": 100, "y_coord_down": True}
            )
            geometry = base64.b64encode(tile).decode()
            data.append({"value": SOLID, "geometry": geometry})
        return {"data": data}


def test_stores_the_outline_of_each_scene_clue(tmp_path):
    db = connect(tmp_path / "cache.sqlite")
    client = LineClient()
    cache_images(client, db, ["1", "2"], "a")
    save_scenes(db, "a", [("1", "road-line", "us-x", 0.9), ("2", "soil", "us-y", 0.9)])
    raw_path("1", tmp_path).parent.mkdir(parents=True, exist_ok=True)
    road().save(raw_path("1", tmp_path), quality=95)
    clues = {
        "us-x": {"outline": {"lines": [SOLID], "pick": "yellowest"}},
        # A clue about the whole scene has nothing to outline.
        "us-y": {},
    }
    assert outline_scenes(db, "a", client, clues, tmp_path) == 1
    assert '"polygon"' in image_scenes(db, "1")[0]["region"]
    assert "0.4" in image_scenes(db, "1")[0]["region"]
    assert image_scenes(db, "2")[0]["region"] is None
