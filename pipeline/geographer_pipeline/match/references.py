"""The candidates a detection is matched against: every clue of its category,
from every country, plus "none of these"."""

from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image

from geographer_pipeline.content.validate import CONTENT_DIR


@dataclass
class Candidate:
    # None stands for "none of these".
    clue: str | None
    # Reference photo vectors, one row each; empty when the clue has none yet.
    # For "none of these", photos of look-alikes that are not clues.
    references: np.ndarray
    # Description vectors: one for a clue, one per negative for "none of these".
    texts: np.ndarray
    # Where each reference photo came from, in the same order, for the eval.
    sources: list[dict] = field(default_factory=list)
    # Matched against the ground of whole photos rather than an object's crop.
    scene: bool = False


def build_candidates(
    categories: list[dict],
    clues: list[dict],
    embedder,
    content_dir: Path = CONTENT_DIR,
) -> dict[str, list[Candidate]]:
    nothing = np.zeros((0, 0), dtype=np.float32)
    candidates = {}
    for category in categories:
        negatives = embedder.embed_texts(category["negatives"])
        sources = category.get("negative_refs", [])
        files = [content_dir / "refs" / ref["file"] for ref in sources]
        photos = nothing
        if files:
            photos = embedder.embed_images([Image.open(file) for file in files])
        scene = category["scene"]
        candidates[category["id"]] = [
            Candidate(None, photos, negatives, sources, scene)
        ]
    for clue in sorted(clues, key=lambda clue: clue["id"]):
        sources = clue.get("references", [])
        files = [content_dir / "refs" / ref["file"] for ref in sources]
        references = nothing
        if files:
            references = embedder.embed_images([Image.open(file) for file in files])
        texts = embedder.embed_texts([clue["visual"]["description"]])
        options = candidates[clue["category"]]
        options.append(
            Candidate(clue["id"], references, texts, sources, options[0].scene)
        )
    return candidates
