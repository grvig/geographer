import base64
import io
import json

import mapbox_vector_tile
from PIL import Image
from test_export_index import TILE_BBOX
from test_mapillary_images import image_data

from geographer_pipeline.areas import AnalysisArea
from geographer_pipeline.cache import area_images, connect
from geographer_pipeline.detect.geometry import Detection
from geographer_pipeline.detect.run import detect_area, detect_category, pick_images
from geographer_pipeline.mapillary.tiles import ImagePoint

AREA = AnalysisArea("test", "FR", TILE_BBOX, limit=3)


def point(image_id, sequence, captured_at, lon=None, is_pano=False):
    if lon is None:
        lon = (TILE_BBOX[0] + TILE_BBOX[2]) / 2
    lat = (TILE_BBOX[1] + TILE_BBOX[3]) / 2
    return ImagePoint(image_id, lon, lat, is_pano, captured_at, sequence)


class FakeClient:
    def tile(self, z, x, y):
        features = [
            {
                "geometry": "POINT(2000 2000)",
                "properties": {"id": 11, "sequence_id": "s", "captured_at": 1},
            }
        ]
        layers = [{"name": "image", "features": features}]
        return mapbox_vector_tile.encode(layers, default_options={"y_coord_down": True})

    def graph(self, path, fields, **params):
        if fields == ["thumb_256_url"]:
            return {"thumb_256_url": path}
        if path == "images":
            return {"data": [image_data(i) for i in params["image_ids"].split(",")]}
        return {"data": []}

    def download(self, url):
        colour = "grey"
        if url.startswith("night"):
            colour = "black"
        buffer = io.BytesIO()
        Image.new("RGB", (400, 300), colour).save(buffer, "JPEG")
        return buffer.getvalue()


def test_picks_consecutive_runs_inside_the_area():
    points = [
        point("1", "a", 3),
        point("2", "a", 1),
        point("3", "a", 2),
        point("4", "b", 1, is_pano=True),
        point("5", "b", 2, lon=TILE_BBOX[2] + 1),
    ]
    assert pick_images(FakeClient(), points, AREA) == ["2", "3", "1"]


def test_can_leave_out_walks():
    area = AnalysisArea("test", "FR", TILE_BBOX, limit=10, drives_only=True)
    west = TILE_BBOX[0]
    # One photo a second: about 1.5 m apart on foot, 15 m apart by car.
    walk = [point(f"w{n}", "walk", n * 1000, west + n * 2e-5) for n in range(1, 5)]
    ride = [point(f"r{n}", "ride", n * 1000, west + n * 2e-4) for n in range(1, 5)]
    assert pick_images(FakeClient(), walk + ride, area) == ["r1", "r2", "r3", "r4"]


def test_leaves_out_night_drives():
    night = [point(f"night{n}", "a", n) for n in range(3)]
    day = [point(f"day{n}", "b", n) for n in range(2)]
    assert pick_images(FakeClient(), night + day, AREA) == ["day0", "day1"]


def test_can_pick_only_the_stretch_past_a_sign():
    area = AnalysisArea("test", "FR", TILE_BBOX, limit=30, near="chevron")
    west = TILE_BBOX[0]
    # About 20 m between photos; the sign stands beside the 80th.
    road = [point(f"a{n}", "a", n, west + n * 2e-4) for n in range(100)]
    elsewhere = [point(f"b{n}", "b", n, west) for n in range(5)]
    sign = (road[80].lon, road[80].lat)
    picked = pick_images(FakeClient(), road + elsewhere, area, [sign])
    assert len(picked) == 30
    assert "a80" in picked
    assert picked[0] not in ("a0", "b0")


class FakeOwl:
    def __init__(self):
        self.calls = 0

    def detect(self, image):
        self.calls += 1
        return [Detection("bollard", "owl", (0.5, 0.5, 0.6, 0.7), 0.45)]


def test_detects_crops_and_resumes(tmp_path):
    db = connect(tmp_path / "cache.sqlite")
    owl = FakeOwl()
    run = (FakeClient(), db, AREA, owl, {})
    assert detect_area(*run, tmp_path / "raw", tmp_path / "crops") == 1
    row = db.execute("SELECT * FROM detections").fetchone()
    assert (row["image_id"], row["id"], row["category"]) == ("11", "d1", "bollard")
    assert json.loads(row["shape"])["type"] == "rect"
    assert (tmp_path / "crops" / "11" / "d1.jpg").exists()
    assert area_images(db, "test")[0]["country"] == "FR"
    # A second run finds nothing left to do.
    assert detect_area(*run, tmp_path / "raw", tmp_path / "crops") == 0
    assert owl.calls == 1
    # Redoing reruns the detectors and replaces the old crops.
    stale = tmp_path / "crops" / "11" / "d9.jpg"
    stale.write_bytes(b"old")
    assert detect_area(*run, tmp_path / "raw", tmp_path / "crops", redo=True) == 1
    assert owl.calls == 2
    assert not stale.exists()


def test_adds_one_category_without_renumbering_the_rest(tmp_path):
    db = connect(tmp_path / "cache.sqlite")
    client = FakeClient()
    dirs = (tmp_path / "raw", tmp_path / "crops")
    detect_area(client, db, AREA, FakeOwl(), {}, *dirs)
    square = "POLYGON((0 0, 400 0, 400 400, 0 400, 0 0))"
    tile = mapbox_vector_tile.encode(
        [{"name": "sign", "features": [{"geometry": square, "properties": {}}]}]
    )
    sign = {"value": "sign--chevron", "geometry": base64.b64encode(tile).decode()}
    light = {"value": "object--street-light", "geometry": sign["geometry"]}
    client.graph = lambda path, fields: {"data": [sign, light]}
    classes = {"sign--chevron": "chevron", "object--street-light": "street-light"}
    # Run twice: the second run replaces the first one's sign.
    for new_id in ("d2", "d3"):
        assert detect_category(client, db, AREA, "chevron", classes, *dirs) == 1
        rows = db.execute("SELECT id, category FROM detections ORDER BY id").fetchall()
        assert [tuple(row) for row in rows] == [("d1", "bollard"), (new_id, "chevron")]
        assert (tmp_path / "crops" / "11" / f"{new_id}.jpg").exists()


def test_adds_an_owl_category_too(tmp_path):
    db = connect(tmp_path / "cache.sqlite")
    client = FakeClient()
    dirs = (tmp_path / "raw", tmp_path / "crops")
    detect_area(client, db, AREA, FakeOwl(), {}, *dirs)
    kerb = Detection("kerb", "owl", (0.1, 0.7, 0.5, 0.9), 0.3)
    owl = FakeOwl()
    owl.detect = lambda image: [kerb]
    assert detect_category(client, db, AREA, "kerb", {}, *dirs, owl=owl) == 1
    rows = db.execute("SELECT id, category FROM detections ORDER BY id").fetchall()
    assert [tuple(row) for row in rows] == [("d1", "bollard"), ("d2", "kerb")]
