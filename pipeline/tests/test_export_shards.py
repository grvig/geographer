import json

import pytest
from test_mapillary_images import FakeClient

from geographer_pipeline.areas import AnalysisArea
from geographer_pipeline.cache import (
    connect,
    save_detections,
    save_matches,
    save_scene_region,
    save_scenes,
)
from geographer_pipeline.detect.geometry import Detection
from geographer_pipeline.export.shards import export_area, shard_shape
from geographer_pipeline.geocode import geocode_images
from geographer_pipeline.mapillary.images import cache_images

AREA = AnalysisArea("test", "FR", [4.0, 47.0, 4.5, 47.5], limit=10)


def analysed_cache(tmp_path):
    db = connect(tmp_path / "cache.sqlite")
    cache_images(FakeClient(), db, ["1", "2", "3"], AREA.name)
    geocode_images(db, AREA.name)
    found = [
        Detection("bollard", "owl", (0.1, 0.2, 0.15, 0.4), 0.456),
        Detection("utility-pole", "mapillary", (0.5, 0.0, 0.6, 0.5), 1.0),
    ]
    save_detections(db, "1", list(zip(["d1", "d2"], found, strict=True)))
    save_detections(db, "2", [])
    return db


def test_writes_one_shard_per_sequence_with_unknown_objects(tmp_path):
    db = analysed_cache(tmp_path)
    [path] = export_area(db, AREA, tmp_path / "images")
    assert path == tmp_path / "images" / "FR" / "seq1.json"
    shard = json.loads(path.read_text(encoding="utf-8"))
    assert shard["schema_version"] == 1
    assert shard["sequence"] == "seq1"
    # Image 3 hasn't been through detection yet, so it isn't exported.
    assert [image["id"] for image in shard["images"]] == ["1", "2"]
    first = shard["images"][0]
    assert (first["country"], first["admin1"]) == ("FR", "Bourgogne")
    assert first["detections"][0] == {
        "id": "d1",
        "category": "bollard",
        "source": "owl",
        "shape": {"type": "rect", "coords": [0.1, 0.2, 0.15, 0.4]},
        "clue": None,
        "confidence": 0.46,
        "alternatives": [],
        "consistent": None,
        "verified": False,
    }
    assert shard["images"][1]["detections"] == []


def test_keeps_hand_drawn_images_and_rebuilds_the_rest(tmp_path):
    db = analysed_cache(tmp_path)
    [path] = export_area(db, AREA, tmp_path / "images")
    shard = json.loads(path.read_text(encoding="utf-8"))
    shard["images"][0]["detections"][0]["clue"] = "edited-by-hand"
    manual = {"id": "9", "detections": [{"verified": False, "source": "manual"}]}
    shard["images"].append(manual)
    path.write_text(json.dumps(shard), encoding="utf-8")
    export_area(db, AREA, tmp_path / "images")
    images = json.loads(path.read_text(encoding="utf-8"))["images"]
    assert [image["id"] for image in images] == ["1", "2", "9"]
    # Edits to generated entries don't survive: labels are the way to change them.
    assert images[0]["detections"][0]["clue"] is None


def test_leaves_out_specks_unless_a_person_checked_them(tmp_path):
    db = analysed_cache(tmp_path)
    # 0.004 of 4000 px is 8 px once the photo is scaled to 2048; 0.02 is 41 px.
    speck = Detection("sign-back", "mapillary", (0.1, 0.1, 0.104, 0.104), 1.0)
    checked = Detection("sign-back", "mapillary", (0.3, 0.1, 0.304, 0.104), 1.0)
    thin = Detection("utility-pole", "mapillary", (0.5, 0.1, 0.502, 0.12), 1.0)
    save_detections(db, "1", [("d1", speck), ("d2", checked), ("d3", thin)])
    labels = verdict("d2", "unknown", [0.3, 0.1, 0.304, 0.104])
    [path] = export_area(db, AREA, tmp_path / "images", labels)
    image = json.loads(path.read_text(encoding="utf-8"))["images"][0]
    assert [entry["id"] for entry in image["detections"]] == ["d2", "d3"]


def test_can_hide_a_categorys_unknown_objects(tmp_path):
    db = analysed_cache(tmp_path)
    [path] = export_area(db, AREA, tmp_path / "images", hidden={"bollard"})
    image = json.loads(path.read_text(encoding="utf-8"))["images"][0]
    assert [entry["id"] for entry in image["detections"]] == ["d2"]


def verdict(detection_id, action, box, **extra):
    label = {"detection_id": detection_id, "action": action, "box": box}
    return {("1", detection_id): {**label, **extra}}


@pytest.mark.parametrize(
    ("label", "expected"),
    [
        (verdict("d1", "accept", [0.1, 0.2, 0.15, 0.4]), ("d1", None, True)),
        # Accepted as fr-b, but the matcher has since stopped picking it.
        (
            verdict("d1", "accept", [0.1, 0.2, 0.15, 0.4], clue="fr-b"),
            ("d1", "fr-b", True),
        ),
        (
            verdict("d1", "relabel", [0.1, 0.2, 0.15, 0.4], clue="fr-b"),
            ("d1", "fr-b", True),
        ),
        (verdict("d1", "reject", [0.1, 0.2, 0.15, 0.4]), ("d2", None, False)),
        (verdict("d1", "unknown", [0.1, 0.2, 0.15, 0.4]), ("d1", None, True)),
        # Labelled when d1 was somewhere else: the label no longer applies.
        (verdict("d1", "reject", [0.7, 0.7, 0.8, 0.8]), ("d1", None, False)),
    ],
)
def test_labels_override_the_matcher(tmp_path, label, expected):
    db = analysed_cache(tmp_path)
    clues = {"fr-b": {"regions": [{"country": "FR", "strength": "typical"}]}}
    [path] = export_area(db, AREA, tmp_path / "images", labels=label, clues=clues)
    first = json.loads(path.read_text(encoding="utf-8"))["images"][0]["detections"][0]
    assert (first["id"], first["clue"], first["verified"]) == expected
    if first["clue"] == "fr-b":
        assert (first["confidence"], first["consistent"]) == (1.0, True)


def test_exports_matches_when_there_are_any(tmp_path):
    db = analysed_cache(tmp_path)
    alternatives = '[{"clue": "be-bollard", "confidence": 0.1}]'
    save_matches(
        db,
        AREA.name,
        [
            ("1", "d1", "fr-bollard", 0.81, alternatives, 1),
            ("1", "d2", None, 0.2, "[]", None),
        ],
    )
    [path] = export_area(db, AREA, tmp_path / "images")
    first, second = json.loads(path.read_text(encoding="utf-8"))["images"][0][
        "detections"
    ]
    assert first["clue"] == "fr-bollard"
    assert first["confidence"] == 0.81
    assert first["alternatives"] == [{"clue": "be-bollard", "confidence": 0.1}]
    assert first["consistent"] is True
    assert (second["clue"], second["confidence"], second["consistent"]) == (
        None,
        0.2,
        None,
    )


def test_outlines_are_simplified_but_stay_polygons():
    wobbly = [[0.1, 0.1], [0.2, 0.1001], [0.3, 0.1], [0.3, 0.5], [0.1, 0.5], [0.1, 0.1]]
    shape = shard_shape({"type": "polygon", "coords": wobbly})
    assert shape["coords"] == [
        [0.1, 0.1],
        [0.3, 0.1],
        [0.3, 0.5],
        [0.1, 0.5],
        [0.1, 0.1],
    ]
    sliver = {"type": "polygon", "coords": [[0.1, 0.1], [0.1001, 0.1], [0.1, 0.1]]}
    assert shard_shape(sliver) == sliver
    rect = {"type": "rect", "coords": [0.1, 0.1, 0.2, 0.2]}
    assert shard_shape(rect) == rect


def test_exports_each_photos_scene_clues(tmp_path):
    db = analysed_cache(tmp_path)
    save_scenes(db, AREA.name, [("2", "road-line", "fr-road-line-white-centre", 0.95)])
    [path] = export_area(db, AREA, tmp_path / "images")
    images = {image["id"]: image for image in json.loads(path.read_text())["images"]}
    assert images["1"]["scene"] == []
    assert images["2"]["scene"] == [
        {"clue": "fr-road-line-white-centre", "confidence": 0.95, "region": None}
    ]


def test_exports_where_a_scene_clue_is(tmp_path):
    db = analysed_cache(tmp_path)
    save_scenes(db, AREA.name, [("2", "road-line", "fr-road-line-white-centre", 0.95)])
    line = {"type": "polygon", "coords": [[0.4, 0.5], [0.5, 0.9], [0.3, 0.9]]}
    save_scene_region(db, "2", "road-line", line)
    [path] = export_area(db, AREA, tmp_path / "images")
    images = {image["id"]: image for image in json.loads(path.read_text())["images"]}
    assert images["2"]["scene"][0]["region"] == line
