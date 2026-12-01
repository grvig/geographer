import sqlite3

import pytest

from geographer_pipeline.cache import MIGRATIONS, SCHEMA_VERSION, CacheError, connect


def test_creates_schema_once_and_reopens(tmp_path):
    path = tmp_path / "nested" / "cache.sqlite"
    db = connect(path)
    tables = {row["name"] for row in db.execute("SELECT name FROM sqlite_master")}
    assert {"images", "detections", "embeddings", "matches"} <= tables
    db.close()
    # Reopening must not try to create the tables again.
    connect(path).close()


def test_upgrades_an_older_cache_in_place(tmp_path):
    path = tmp_path / "cache.sqlite"
    old = sqlite3.connect(path)
    old.executescript(MIGRATIONS[0])
    old.execute(
        "INSERT INTO images (id, area, sequence, lon, lat, is_pano,"
        " captured_at, creator, width, height, thumb_url)"
        " VALUES ('1', 'a', 's', 0, 0, 0, 0, '', 1, 1, '')"
    )
    old.execute("PRAGMA user_version = 1")
    old.commit()
    old.close()
    db = connect(path)
    assert db.execute("PRAGMA user_version").fetchone()[0] == SCHEMA_VERSION
    assert db.execute("SELECT id FROM images").fetchone()["id"] == "1"
    assert db.execute("SELECT count(*) FROM matches").fetchone()[0] == 0


def test_rejects_a_cache_from_a_newer_schema_version(tmp_path):
    path = tmp_path / "cache.sqlite"
    old = sqlite3.connect(path)
    old.execute("PRAGMA user_version = 99")
    old.close()
    with pytest.raises(CacheError, match="newer"):
        connect(path)


def test_counts_photos_objects_and_matches_per_area(tmp_path):
    from test_mapillary_images import FakeClient

    from geographer_pipeline.cache import area_counts, save_detections, save_matches
    from geographer_pipeline.detect.geometry import Detection
    from geographer_pipeline.mapillary.images import cache_images

    db = connect(tmp_path / "cache.sqlite")
    cache_images(FakeClient(), db, ["1", "2"], "a")
    bollard = Detection("bollard", "owl", (0.1, 0.1, 0.2, 0.2), 0.5)
    save_detections(db, "1", [("d1", bollard), ("d2", bollard)])
    save_matches(
        db, "a", [("1", "d1", "fr-x", 0.9, "[]", 1), ("1", "d2", None, 0.2, "[]", None)]
    )
    assert area_counts(db) == {
        "a": {"photos": 2, "detected": 1, "objects": 2, "matched": 1}
    }
