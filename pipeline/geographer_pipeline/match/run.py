"""The match stage for one area: embed new crops, then match every detection."""

import json
from pathlib import Path

import numpy as np

from geographer_pipeline.cache import area_embeddings, save_matches
from geographer_pipeline.detect.crop import CROPS_DIR
from geographer_pipeline.match.embed import embed_area, embed_views
from geographer_pipeline.match.location import is_consistent
from geographer_pipeline.match.score import candidate_scores, decide


def area_vectors(
    db,
    area: str,
    embedder,
    crops_dir: Path = CROPS_DIR,
    views: dict | None = None,
) -> list:
    """Each detection in the area with the vectors of its crop and its views."""
    embed_area(db, area, embedder, crops_dir)
    vectors = area_embeddings(db, area, embedder.name)
    detections = db.execute(
        "SELECT d.image_id, d.id, d.category, d.shape, i.country, i.admin1,"
        " i.creator, i.captured_at FROM detections d"
        " JOIN images i ON i.id = d.image_id WHERE i.area = ?",
        (area,),
    ).fetchall()
    parts = embed_views(detections, views or {}, embedder, crops_dir)
    found = []
    for row in detections:
        key = (row["image_id"], row["id"])
        found.append((row, [vectors[key], *parts.get(key, [])]))
    return found


def best_scores(vectors: list, options: list, settings) -> np.ndarray:
    # Each candidate keeps its best score over the whole crop and its views.
    return np.max([candidate_scores(v, options, settings) for v in vectors], axis=0)


def match_area(
    db,
    area: str,
    embedder,
    candidates: dict,
    clues: dict,
    settings,
    crops_dir: Path = CROPS_DIR,
    views: dict | None = None,
    probes: dict | None = None,
) -> tuple[int, int]:
    probes = probes or {}
    rows = []
    for row, vectors in area_vectors(db, area, embedder, crops_dir, views):
        options = candidates.get(row["category"])
        if options is None:
            # The category was removed from the content since detection ran.
            continue
        probe = probes.get(row["category"])
        if probe:
            match = probe.match(vectors[0])
        else:
            match = decide(options, best_scores(vectors, options, settings), settings)
        # The location only labels the match; it never changes it.
        consistent = None
        if match.clue:
            clue = clues[match.clue]
            consistent = is_consistent(clue, row["country"], row["admin1"])
        alternatives = [{"clue": c, "confidence": p} for c, p in match.alternatives]
        rows.append(
            (
                row["image_id"],
                row["id"],
                match.clue,
                match.confidence,
                json.dumps(alternatives),
                consistent,
            )
        )
    save_matches(db, area, rows)
    matched = sum(1 for row in rows if row[2])
    return len(rows), matched
