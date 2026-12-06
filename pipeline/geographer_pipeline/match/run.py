"""The match stage for one area: embed new crops, then match every detection."""

import json
from pathlib import Path

import numpy as np

from geographer_pipeline.cache import area_embeddings, save_matches
from geographer_pipeline.detect.crop import CROPS_DIR
from geographer_pipeline.match.embed import embed_area, embed_views
from geographer_pipeline.match.location import is_consistent
from geographer_pipeline.match.score import candidate_scores, decide


def area_scores(
    db,
    area: str,
    embedder,
    candidates: dict,
    settings,
    crops_dir: Path = CROPS_DIR,
    views: dict | None = None,
) -> list:
    """Each detection in the area with its scores for its category's candidates."""
    embed_area(db, area, embedder, crops_dir)
    vectors = area_embeddings(db, area, embedder.name)
    detections = db.execute(
        "SELECT d.image_id, d.id, d.category, d.shape, i.country, i.admin1"
        " FROM detections d"
        " JOIN images i ON i.id = d.image_id WHERE i.area = ?",
        (area,),
    ).fetchall()
    parts = embed_views(detections, views or {}, embedder, crops_dir)
    scored = []
    for row in detections:
        options = candidates.get(row["category"])
        if options is None:
            # The category was removed from the content since detection ran.
            continue
        key = (row["image_id"], row["id"])
        # Each candidate keeps its best score over the whole crop and its views.
        found = [vectors[key], *parts.get(key, [])]
        scores = np.max([candidate_scores(v, options, settings) for v in found], axis=0)
        scored.append((row, scores))
    return scored


def match_area(
    db,
    area: str,
    embedder,
    candidates: dict,
    clues: dict,
    settings,
    crops_dir: Path = CROPS_DIR,
    views: dict | None = None,
) -> tuple[int, int]:
    scored = area_scores(db, area, embedder, candidates, settings, crops_dir, views)
    rows = []
    for row, scores in scored:
        options = candidates[row["category"]]
        match = decide(options, scores, settings)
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
