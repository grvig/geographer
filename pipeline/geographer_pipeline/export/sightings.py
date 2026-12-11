"""sightings.json: for each clue, the analysed photos it was found in, so the site
can send people from a clue's page to real places that show it.

It reads the published shards, so hand-made entries and labels count too.
"""

import json
from pathlib import Path

from geographer_pipeline.export.index import write_json
from geographer_pipeline.export.shards import SHARD_DIR

# Must match the site's schema for this file.
SCHEMA_VERSION = 1
SIGHTINGS_FILE = SHARD_DIR.parent / "sightings.json"
# Enough examples to choose from without making the file large.
EXAMPLES = 12


def spread(spots: list[dict]) -> list[dict]:
    # Evenly through the list, which is in order of country and drive: the first
    # dozen would often be one car's photos of a single bend.
    count = min(EXAMPLES, len(spots))
    return [spots[n * len(spots) // count] for n in range(count)]


def collect_sightings(shard_dir: Path = SHARD_DIR) -> dict:
    found: dict[str, list[dict]] = {}
    for path in sorted(shard_dir.glob("*/*.json")):
        shard = json.loads(path.read_text(encoding="utf-8"))
        for image in shard["images"]:
            clues = {d["clue"] for d in image["detections"] if d["clue"]}
            # Scene clues too, such as road lines, which belong to the whole photo.
            clues.update(scene["clue"] for scene in image.get("scene", []))
            for clue in sorted(clues):
                spot = {"country": path.parent.name, "image": image["id"]}
                found.setdefault(clue, []).append(spot)
    sightings = {}
    for clue, spots in sorted(found.items()):
        sightings[clue] = {"count": len(spots), "examples": spread(spots)}
    return {"schema_version": SCHEMA_VERSION, "clues": sightings}


def write_sightings(shard_dir: Path = SHARD_DIR, out: Path = SIGHTINGS_FILE) -> int:
    data = collect_sightings(shard_dir)
    write_json(out, data)
    return len(data["clues"])
