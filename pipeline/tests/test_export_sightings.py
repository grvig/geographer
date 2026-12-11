import json

from geographer_pipeline.export import sightings
from geographer_pipeline.export.sightings import (
    collect_sightings,
    spread,
    write_sightings,
)


def shard(images):
    return {"schema_version": 1, "sequence": "s", "images": images}


def image(image_id, *clues):
    detections = [{"clue": clue} for clue in clues]
    return {"id": image_id, "detections": detections}


def test_lists_each_clue_once_per_photo(tmp_path, monkeypatch):
    (tmp_path / "FR").mkdir()
    (tmp_path / "IN").mkdir()
    fr = shard([image("1", "fr-a", "fr-a", None), image("2", "fr-b"), image("3")])
    (tmp_path / "FR" / "s.json").write_text(json.dumps(fr), encoding="utf-8")
    india = shard([image("9", "fr-a")])
    (tmp_path / "IN" / "t.json").write_text(json.dumps(india), encoding="utf-8")
    data = collect_sightings(tmp_path)
    assert data["clues"]["fr-a"] == {
        "count": 2,
        "examples": [
            {"country": "FR", "image": "1"},
            {"country": "IN", "image": "9"},
        ],
    }
    assert data["clues"]["fr-b"]["count"] == 1
    monkeypatch.setattr(sightings, "EXAMPLES", 1)
    out = tmp_path / "sightings.json"
    assert write_sightings(tmp_path, out) == 2
    written = json.loads(out.read_text(encoding="utf-8"))
    assert written["clues"]["fr-a"]["count"] == 2
    assert len(written["clues"]["fr-a"]["examples"]) == 1


def test_examples_are_spread_over_countries_and_drives():
    spots = [{"country": "BR", "image": str(n)} for n in range(30)]
    spots += [{"country": "US", "image": str(n)} for n in range(30, 60)]
    chosen = spread(spots)
    assert len(chosen) == sightings.EXAMPLES
    assert [spot["country"] for spot in chosen].count("US") == 6
    assert spread(spots[:2]) == spots[:2]


def test_counts_scene_clues_too(tmp_path):
    (tmp_path / "US").mkdir()
    lined = {**image("4"), "scene": [{"clue": "us-line", "confidence": 0.9}]}
    path = tmp_path / "US" / "s.json"
    path.write_text(json.dumps(shard([lined])), encoding="utf-8")
    data = collect_sightings(tmp_path)
    assert data["clues"]["us-line"]["examples"] == [{"country": "US", "image": "4"}]
