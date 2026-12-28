"""Local cache in data/cache.sqlite, so every stage can resume where it stopped."""

import json
import sqlite3
from pathlib import Path

import numpy as np

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
CACHE_FILE = DATA_DIR / "cache.sqlite"

# Each entry moves the cache up one version. Never edit an entry once a cache
# has been built with it; add a new one instead.
MIGRATIONS = [
    """
CREATE TABLE images (
    id TEXT PRIMARY KEY,
    area TEXT NOT NULL,
    sequence TEXT NOT NULL,
    lon REAL NOT NULL,
    lat REAL NOT NULL,
    is_pano INTEGER NOT NULL,
    captured_at INTEGER NOT NULL,
    creator TEXT NOT NULL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    thumb_url TEXT NOT NULL,
    country TEXT,
    admin1 TEXT,
    detected INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX images_by_area ON images (area);

-- shape is JSON {"type": "rect" | "polygon", "coords": ...} in 0-1 image coordinates.
CREATE TABLE detections (
    image_id TEXT NOT NULL REFERENCES images (id) ON DELETE CASCADE,
    id TEXT NOT NULL,
    category TEXT NOT NULL,
    source TEXT NOT NULL,
    shape TEXT NOT NULL,
    score REAL NOT NULL,
    PRIMARY KEY (image_id, id)
);
""",
    """
-- One vector per detection crop and model.
CREATE TABLE embeddings (
    image_id TEXT NOT NULL,
    detection_id TEXT NOT NULL,
    model TEXT NOT NULL,
    vector BLOB NOT NULL,
    PRIMARY KEY (image_id, detection_id, model),
    FOREIGN KEY (image_id, detection_id)
        REFERENCES detections (image_id, id) ON DELETE CASCADE
);

-- clue is NULL when the matcher abstained. alternatives is JSON
-- [{"clue", "confidence"}]. consistent is NULL when there is no clue.
CREATE TABLE matches (
    image_id TEXT NOT NULL,
    detection_id TEXT NOT NULL,
    clue TEXT,
    confidence REAL NOT NULL,
    alternatives TEXT NOT NULL,
    consistent INTEGER,
    PRIMARY KEY (image_id, detection_id),
    FOREIGN KEY (image_id, detection_id)
        REFERENCES detections (image_id, id) ON DELETE CASCADE
);
""",
    """
-- The scene clue found in each photo, per scene category; none when it abstained.
CREATE TABLE scenes (
    image_id TEXT NOT NULL REFERENCES images (id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    clue TEXT NOT NULL,
    confidence REAL NOT NULL,
    PRIMARY KEY (image_id, category)
);
""",
    """
-- The part of the photo the scene clue is about, as in detections.shape. NULL
-- until `outline` has run, or when Mapillary traced nothing that fits.
ALTER TABLE scenes ADD COLUMN region TEXT;
""",
]
SCHEMA_VERSION = len(MIGRATIONS)


class CacheError(Exception):
    pass


def connect(path: Path = CACHE_FILE) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    version = db.execute("PRAGMA user_version").fetchone()[0]
    if version > SCHEMA_VERSION:
        db.close()
        raise CacheError(
            f"{path} uses cache schema {version}, newer than this code's "
            f"{SCHEMA_VERSION}. Update the code or delete the file to rebuild it."
        )
    for number, script in enumerate(MIGRATIONS[version:], version + 1):
        db.executescript(script)
        db.execute(f"PRAGMA user_version = {number}")
    return db


def missing_image_ids(db: sqlite3.Connection, ids: list[str]) -> list[str]:
    known = {row["id"] for row in db.execute("SELECT id FROM images")}
    return [image_id for image_id in ids if image_id not in known]


def save_images(db: sqlite3.Connection, images: list, area: str) -> None:
    rows = [
        (
            image.id,
            area,
            image.sequence,
            image.lon,
            image.lat,
            image.is_pano,
            image.captured_at,
            image.creator,
            image.width,
            image.height,
            image.thumb_url,
        )
        for image in images
    ]
    with db:
        db.executemany(
            "INSERT OR IGNORE INTO images (id, area, sequence, lon, lat, is_pano,"
            " captured_at, creator, width, height, thumb_url)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            rows,
        )


def area_images(db: sqlite3.Connection, area: str) -> list[sqlite3.Row]:
    return db.execute(
        "SELECT * FROM images WHERE area = ? ORDER BY sequence, captured_at", (area,)
    ).fetchall()


def forget_sequences(db: sqlite3.Connection, sequences: list[str]) -> int:
    # Detections, embeddings and matches go with their images.
    with db:
        cursor = db.executemany(
            "DELETE FROM images WHERE sequence = ?", [(s,) for s in sequences]
        )
    return cursor.rowcount


def insert_detections(db: sqlite3.Connection, image_id: str, detections: list) -> None:
    rows = [
        (image_id, detection_id, d.category, d.source, json.dumps(d.shape()), d.score)
        for detection_id, d in detections
    ]
    db.executemany("INSERT INTO detections VALUES (?, ?, ?, ?, ?, ?)", rows)


def save_detections(db: sqlite3.Connection, image_id: str, detections: list) -> None:
    # detections: (id, Detection) pairs. Replaces whatever the image had before.
    with db:
        db.execute("DELETE FROM detections WHERE image_id = ?", (image_id,))
        insert_detections(db, image_id, detections)
        db.execute("UPDATE images SET detected = 1 WHERE id = ?", (image_id,))


def replace_category(
    db: sqlite3.Connection, image_id: str, category: str, detections: list
) -> list:
    # Swaps one category's objects and leaves the rest alone. New ids carry on
    # after the highest one, so labels on other objects keep pointing at them.
    old = image_detections(db, image_id)
    last = max((int(row["id"][1:]) for row in old), default=0)
    named = [(f"d{number}", d) for number, d in enumerate(detections, last + 1)]
    with db:
        db.execute(
            "DELETE FROM detections WHERE image_id = ? AND category = ?",
            (image_id, category),
        )
        insert_detections(db, image_id, named)
    return named


def image_detections(db: sqlite3.Connection, image_id: str) -> list[sqlite3.Row]:
    # Insertion order keeps d2 before d10.
    return db.execute(
        "SELECT * FROM detections WHERE image_id = ? ORDER BY rowid", (image_id,)
    ).fetchall()


def unembedded_detections(db: sqlite3.Connection, area: str, model: str) -> list:
    return db.execute(
        "SELECT d.image_id, d.id FROM detections d"
        " JOIN images i ON i.id = d.image_id"
        " LEFT JOIN embeddings e ON e.image_id = d.image_id"
        " AND e.detection_id = d.id AND e.model = ?"
        " WHERE i.area = ? AND e.vector IS NULL ORDER BY d.image_id, d.rowid",
        (model, area),
    ).fetchall()


def save_embeddings(db: sqlite3.Connection, keys: list, model: str, vectors) -> None:
    # keys: (image id, detection id) pairs, one per row of vectors.
    rows = [
        (image_id, detection_id, model, vector.astype(np.float32).tobytes())
        for (image_id, detection_id), vector in zip(keys, vectors, strict=True)
    ]
    with db:
        db.executemany("INSERT OR REPLACE INTO embeddings VALUES (?, ?, ?, ?)", rows)


def area_embeddings(db: sqlite3.Connection, area: str, model: str) -> dict:
    rows = db.execute(
        "SELECT e.image_id, e.detection_id, e.vector FROM embeddings e"
        " JOIN images i ON i.id = e.image_id WHERE i.area = ? AND e.model = ?",
        (area, model),
    )
    return {
        (row["image_id"], row["detection_id"]): np.frombuffer(row["vector"], np.float32)
        for row in rows
    }


def save_matches(db: sqlite3.Connection, area: str, rows: list) -> None:
    # Matching is cheap, so each run replaces the area's matches wholesale.
    with db:
        db.execute(
            "DELETE FROM matches WHERE image_id IN"
            " (SELECT id FROM images WHERE area = ?)",
            (area,),
        )
        db.executemany("INSERT INTO matches VALUES (?, ?, ?, ?, ?, ?)", rows)


def save_scenes(db: sqlite3.Connection, area: str, rows: list) -> None:
    with db:
        db.execute(
            "DELETE FROM scenes WHERE image_id IN"
            " (SELECT id FROM images WHERE area = ?)",
            (area,),
        )
        db.executemany(
            "INSERT INTO scenes (image_id, category, clue, confidence)"
            " VALUES (?, ?, ?, ?)",
            rows,
        )


def unoutlined_scenes(db: sqlite3.Connection, area: str) -> list[sqlite3.Row]:
    return db.execute(
        "SELECT scenes.* FROM scenes JOIN images ON images.id = image_id"
        " WHERE area = ? AND region IS NULL",
        (area,),
    ).fetchall()


def save_scene_region(
    db: sqlite3.Connection, image_id: str, category: str, shape: dict
) -> None:
    with db:
        db.execute(
            "UPDATE scenes SET region = ? WHERE image_id = ? AND category = ?",
            (json.dumps(shape), image_id, category),
        )


def image_scenes(db: sqlite3.Connection, image_id: str) -> list[sqlite3.Row]:
    return db.execute(
        "SELECT * FROM scenes WHERE image_id = ? ORDER BY confidence DESC", (image_id,)
    ).fetchall()


def image_matches(db: sqlite3.Connection, image_id: str) -> dict[str, sqlite3.Row]:
    rows = db.execute("SELECT * FROM matches WHERE image_id = ?", (image_id,))
    return {row["detection_id"]: row for row in rows}


def area_counts(db: sqlite3.Connection) -> dict[str, dict[str, int]]:
    # Per area: photos cached, photos detected, objects found, objects matched.
    counts: dict[str, dict[str, int]] = {}
    for row in db.execute(
        "SELECT area, count(*), sum(detected) FROM images GROUP BY area"
    ):
        counts[row[0]] = {
            "photos": row[1],
            "detected": row[2],
            "objects": 0,
            "matched": 0,
        }
    for row in db.execute(
        "SELECT i.area, count(*) FROM detections d"
        " JOIN images i ON i.id = d.image_id GROUP BY i.area"
    ):
        counts[row[0]]["objects"] = row[1]
    for row in db.execute(
        "SELECT i.area, count(*) FROM matches m"
        " JOIN images i ON i.id = m.image_id WHERE m.clue IS NOT NULL GROUP BY i.area"
    ):
        counts[row[0]]["matched"] = row[1]
    return counts
