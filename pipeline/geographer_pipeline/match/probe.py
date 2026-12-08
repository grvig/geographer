"""A small classifier trained on labelled crops, for categories with enough of them.

Comparing a crop with reference photos rewards the same light and camera as much
as the same object. A logistic regression on the same CLIP vectors learns which
differences matter, and holds up better on drives it hasn't seen.
"""

from dataclasses import dataclass

import numpy as np

from geographer_pipeline.match.score import MIN_ALTERNATIVE, Match

# Fewer checked examples of a clue than this are too few to learn it from.
MIN_EXAMPLES = 15
# How closely to follow the examples: higher trusts them more. 10 did best with
# whole drives held out.
STRENGTH = 10


@dataclass
class Probe:
    model: object
    threshold: float

    def match(self, vector: np.ndarray) -> Match:
        odds = self.model.predict_proba(vector.reshape(1, -1))[0]
        # The classes are clue ids, and "" for "none of these".
        ranked = sorted(
            zip(self.model.classes_, odds, strict=True), key=lambda r: -r[1]
        )
        clues = [(str(clue), float(p)) for clue, p in ranked if clue]
        best, best_p = clues[0]
        others = clues[1:]
        clue = best
        if best_p < self.threshold:
            clue = None
            others = clues
        alternatives = [(c, round(p, 2)) for c, p in others[:3] if p >= MIN_ALTERNATIVE]
        return Match(clue, round(best_p, 2), alternatives)


def train_probe(examples: list, threshold: float) -> Probe | None:
    """None when no clue has enough examples, or there is nothing to tell it from."""
    from sklearn.linear_model import LogisticRegression

    counts = {}
    for example in examples:
        truth = example.truth or ""
        counts[truth] = counts.get(truth, 0) + 1
    known = [
        example for example in examples if counts[example.truth or ""] >= MIN_EXAMPLES
    ]
    truths = [example.truth or "" for example in known]
    # Without examples of "none of these", everything would be named as a clue.
    if "" not in truths or len(set(truths)) < 2:
        return None
    model = LogisticRegression(C=STRENGTH, class_weight="balanced", max_iter=1000)
    model.fit(np.stack([example.vectors[0] for example in known]), truths)
    return Probe(model, threshold)


def train_probes(examples: list, settings) -> dict[str, Probe]:
    """A classifier for each category the settings name, where labels allow one."""
    probes = {}
    for category, threshold in settings.probes.items():
        mine = [example for example in examples if example.category == category]
        probe = train_probe(mine, threshold)
        if probe:
            probes[category] = probe
    return probes
