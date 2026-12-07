"""Tests the matcher on what we know the answer for.

Two kinds of test object: each clue's reference photos, tested without any photo
from the same drive, and detections a person has labelled in the curation tool.
"""

import json
from collections import Counter
from dataclasses import dataclass, replace

import numpy as np

from geographer_pipeline.detect.geometry import iou
from geographer_pipeline.export.shards import shape_box
from geographer_pipeline.match.score import candidate_scores, decide

# The abstain settings the sweep tries.
THRESHOLDS = [0.5, 0.6, 0.75, 0.9]
MARGINS = [0.0, 0.1, 0.2]


@dataclass
class Sample:
    category: str
    # None for an object that is no clue: the matcher should abstain on it.
    truth: str | None
    candidates: list
    scores: np.ndarray


@dataclass
class Result:
    category: str
    truth: str | None
    # None when the matcher abstained.
    predicted: str | None
    confidence: float


def drive(source: dict) -> tuple[str, str]:
    # One person's photos from one day: often frames seconds apart, showing the
    # same kind of post in the same light.
    return source["creator"], source["captured_at"]


def leave_drive_out(candidates: dict, settings) -> list[Sample]:
    samples = []
    for category, options in sorted(candidates.items()):
        for index, candidate in enumerate(options):
            drives = [drive(source) for source in candidate.sources]
            for vector, own in zip(candidate.references, drives, strict=True):
                kept = candidate.references[[other != own for other in drives]]
                held_out = list(options)
                held_out[index] = replace(candidate, references=kept)
                scores = candidate_scores(vector, held_out, settings)
                samples.append(Sample(category, candidate.clue, held_out, scores))
    return samples


def labelled(scored: list, labels: dict, candidates: dict) -> list[Sample]:
    # scored: (detection row, scores) pairs from match.run.area_scores.
    samples = []
    for row, scores in scored:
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
        options = candidates[row["category"]]
        # A photo the matcher compares against would be tested on itself.
        used = {s["mapillary_image_id"] for option in options for s in option.sources}
        if row["image_id"] in used:
            continue
        samples.append(Sample(row["category"], label.get("clue"), options, scores))
    return samples


def judge(samples: list[Sample], settings) -> list[Result]:
    results = []
    for sample in samples:
        match = decide(sample.candidates, sample.scores, settings)
        results.append(
            Result(sample.category, sample.truth, match.clue, match.confidence)
        )
    return results


def report(results: list[Result]) -> str:
    if not results:
        return "Nothing to evaluate yet."
    lines = ["category          tested  right  wrong  abstained"]
    for category in sorted({result.category for result in results}):
        mine = [result for result in results if result.category == category]
        right = sum(1 for result in mine if result.predicted == result.truth)
        abstained = sum(
            1 for result in mine if result.predicted is None and result.truth
        )
        wrong = len(mine) - right - abstained
        lines.append(
            f"{category:<17} {len(mine):>6} {right:>6} {wrong:>6} {abstained:>10}"
        )
    confused = Counter(
        (result.truth, result.predicted)
        for result in results
        if result.predicted not in (None, result.truth)
    )
    if confused:
        lines.append("")
        lines.append("Most confused (truth -> predicted):")
        for (truth, predicted), count in confused.most_common(5):
            lines.append(f"  {truth or 'no clue'} -> {predicted}: {count}")
    return "\n".join(lines)


def sweep(samples: list[Sample], settings) -> str:
    # What each pair of abstain settings would get right, wrong and miss. A
    # wrong answer costs more than a missed one, so the loosest pair before the
    # wrong answers climb is the one to pick.
    lines = ["threshold  margin  right  wrong  missed"]
    for threshold in THRESHOLDS:
        for margin in MARGINS:
            tried = replace(settings, threshold=threshold, margin=margin)
            results = judge(samples, tried)
            right = sum(1 for result in results if result.predicted == result.truth)
            missed = sum(
                1 for result in results if result.predicted is None and result.truth
            )
            wrong = len(results) - right - missed
            line = f"{threshold:>9} {margin:>7} {right:>6} {wrong:>6} {missed:>7}"
            if (threshold, margin) == (settings.threshold, settings.margin):
                line += "  (current)"
            lines.append(line)
    return "\n".join(lines)
