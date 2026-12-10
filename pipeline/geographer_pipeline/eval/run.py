"""Tests the matcher on what we know the answer for.

Each example (see match.examples) is matched without any reference from its own
drive, the way an object in a new place would be.
"""

from collections import Counter
from dataclasses import dataclass, replace

import numpy as np

from geographer_pipeline.match.probe import train_probe
from geographer_pipeline.match.run import best_scores
from geographer_pipeline.match.score import decide

# The abstain settings the sweep tries.
THRESHOLDS = [0.5, 0.6, 0.75, 0.9]
MARGINS = [0.0, 0.1, 0.2]
PROBE_THRESHOLDS = [0.5, 0.6, 0.7, 0.8, 0.9]
# The scoring settings it tries: how much the photos count against the
# description, and how sharply the softmax picks a winner.
WEIGHTS = [0.5, 0.65, 0.75, 0.85, 1.0]
TEMPERATURES = [0.01, 0.02, 0.04]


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


def without_drive(options: list, drive: tuple[str, str]) -> list:
    held_out = []
    for option in options:
        kept = [
            row
            for row, source in enumerate(option.sources)
            if (source["creator"], source["captured_at"]) != drive
        ]
        held_out.append(replace(option, references=option.references[kept]))
    return held_out


def score_examples(examples: list, candidates: dict, settings) -> list[Sample]:
    samples = []
    for example in examples:
        held_out = without_drive(candidates[example.category], example.drive)
        scores = best_scores(example.vectors, held_out, settings)
        samples.append(Sample(example.category, example.truth, held_out, scores))
    return samples


def judge(samples: list[Sample], settings) -> list[Result]:
    results = []
    for sample in samples:
        match = decide(sample.candidates, sample.scores, settings)
        results.append(
            Result(sample.category, sample.truth, match.clue, match.confidence)
        )
    return results


def probe_matches(examples: list) -> list[tuple]:
    # (example, match) pairs, each from a classifier trained without that
    # example's drive. A category whose training set is too small is left out.
    pairs = []
    for category in sorted({example.category for example in examples}):
        mine = [example for example in examples if example.category == category]
        for drive in sorted({example.drive for example in mine}):
            rest = [example for example in mine if example.drive != drive]
            probe = train_probe(rest, 0.0)
            if probe is None:
                continue
            tested = [example for example in mine if example.drive == drive]
            pairs += [(e, probe.match(e.vectors[0])) for e in tested]
    return pairs


def probe_sweep(examples: list) -> str:
    """How the classifiers would do at several thresholds."""
    lines = ["category          threshold  right  wrong  missed"]
    pairs = probe_matches(examples)
    for category in sorted({example.category for example, _ in pairs}):
        for threshold in PROBE_THRESHOLDS:
            right = wrong = missed = 0
            for example, match in pairs:
                if example.category != category:
                    continue
                named = None
                if match.confidence >= threshold:
                    named = match.clue
                if named == example.truth:
                    right += 1
                elif named is None:
                    missed += 1
                else:
                    wrong += 1
            lines.append(
                f"{category:<17} {threshold:>9} {right:>6} {wrong:>6} {missed:>7}"
            )
    return "\n".join(lines)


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


def tally(results: list[Result]) -> tuple[int, int, int]:
    right = sum(1 for result in results if result.predicted == result.truth)
    missed = sum(1 for result in results if result.predicted is None and result.truth)
    return right, len(results) - right - missed, missed


def sweep(samples: list[Sample], settings) -> str:
    # What each pair of abstain settings would get right, wrong and miss. A
    # wrong answer costs more than a missed one, so the loosest pair before the
    # wrong answers climb is the one to pick.
    lines = ["threshold  margin  right  wrong  missed"]
    for threshold in THRESHOLDS:
        for margin in MARGINS:
            tried = replace(settings, threshold=threshold, margin=margin)
            right, wrong, missed = tally(judge(samples, tried))
            line = f"{threshold:>9} {margin:>7} {right:>6} {wrong:>6} {missed:>7}"
            if (threshold, margin) == (settings.threshold, settings.margin):
                line += "  (current)"
            lines.append(line)
    return "\n".join(lines)


def weight_sweep(examples: list, candidates: dict, settings) -> str:
    # Every weight means scoring all the examples again, at the current
    # abstain settings.
    lines = ["weight  temperature  right  wrong  missed"]
    for weight in WEIGHTS:
        weighted = replace(settings, weight=weight)
        samples = score_examples(examples, candidates, weighted)
        for temperature in TEMPERATURES:
            tried = replace(weighted, temperature=temperature)
            right, wrong, missed = tally(judge(samples, tried))
            line = f"{weight:>6} {temperature:>12} {right:>6} {wrong:>6} {missed:>7}"
            if (weight, temperature) == (settings.weight, settings.temperature):
                line += "  (current)"
            lines.append(line)
    return "\n".join(lines)
