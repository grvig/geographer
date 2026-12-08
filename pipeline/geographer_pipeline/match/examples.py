"""Objects whose answer is known: reference photos, and detections a person labelled."""

import json
from dataclasses import dataclass

import numpy as np

from geographer_pipeline.content.refs import capture_day
from geographer_pipeline.detect.geometry import iou
from geographer_pipeline.export.shards import shape_box


@dataclass
class Example:
    category: str
    # None for an object that is no clue.
    truth: str | None
    # Who took it and on which day. Photos from one drive are often seconds
    # apart, showing the same kind of post in the same light.
    drive: tuple[str, str]
    # The crop's vector, then those of its views.
    vectors: list[np.ndarray]


def reference_examples(candidates: dict) -> list[Example]:
    examples = []
    for category, options in sorted(candidates.items()):
        for option in options:
            for vector, source in zip(option.references, option.sources, strict=True):
                drive = (source["creator"], source["captured_at"])
                examples.append(Example(category, option.clue, drive, [vector]))
    return examples


def label_examples(found: list, labels: dict, candidates: dict) -> list[Example]:
    # found: (detection row, vectors) pairs from match.run.area_vectors.
    examples = []
    for row, vectors in found:
        label = labels.get((row["image_id"], row["id"]))
        if label is None:
            continue
        # Older accepts didn't record which clue they confirmed.
        if label["action"] == "accept" and "clue" not in label:
            continue
        # Detection was rerun and the id now points at another object.
        box = shape_box(json.loads(row["shape"]))
        if iou(tuple(label["box"]), box) <= 0.5:
            continue
        # Reference photos are examples already.
        options = candidates[row["category"]]
        used = {s["mapillary_image_id"] for option in options for s in option.sources}
        if row["image_id"] in used:
            continue
        drive = (row["creator"], capture_day(row))
        examples.append(Example(row["category"], label.get("clue"), drive, vectors))
    return examples
