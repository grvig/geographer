import numpy as np

from geographer_pipeline.eval.run import (
    Result,
    Sample,
    judge,
    labelled,
    leave_one_out,
    report,
    sweep,
)
from geographer_pipeline.match.references import Candidate
from geographer_pipeline.match.settings import Settings

# Visual only, so the test doesn't depend on descriptions.
SETTINGS = Settings("m", "p", 1.0, 0.02, 0.5, 0.5, 0.1)
NONE = np.zeros((0, 0), dtype=np.float32)
TEXT = np.zeros((1, 2), dtype=np.float32)


def unit(angle):
    return np.array([np.cos(angle), np.sin(angle)], dtype=np.float32)


def test_each_reference_is_matched_without_itself():
    # Two clues whose photos point in clearly different directions. A clue with
    # a single photo has nothing left once that photo is held out.
    candidates = {
        "bollard": [
            Candidate(None, NONE, TEXT),
            Candidate("fr-bollard", np.stack([unit(0), unit(0.05)]), TEXT),
            Candidate("in-bollard", np.stack([unit(1.5)]), TEXT),
        ]
    }
    results = judge(leave_one_out(candidates, SETTINGS), SETTINGS)
    assert [(r.truth, r.predicted) for r in results] == [
        ("fr-bollard", "fr-bollard"),
        ("fr-bollard", "fr-bollard"),
        ("in-bollard", None),
    ]


def test_report_counts_right_wrong_and_abstained():
    results = [
        Result("bollard", "fr-a", "fr-a", 0.9),
        Result("bollard", "fr-a", "in-b", 0.7),
        Result("bollard", "in-b", None, 0.3),
        # Not a clue at all: abstaining is right, naming a clue is wrong.
        Result("bollard", None, None, 0.4),
        Result("bollard", None, "fr-a", 0.8),
    ]
    text = report(results)
    assert "bollard                5      2      2          1" in text
    assert "fr-a -> in-b: 1" in text
    assert "no clue -> fr-a: 1" in text
    assert report([]) == "Nothing to evaluate yet."


def test_labelled_objects_are_tested_against_their_label():
    candidates = {"bollard": [Candidate(None, NONE, TEXT)]}
    shape = '{"type": "rect", "coords": [0.1, 0.1, 0.2, 0.3]}'
    scored = [
        ({"image_id": "1", "id": f"d{n}", "category": "bollard", "shape": shape}, n)
        for n in range(5)
    ]
    box = [0.1, 0.1, 0.2, 0.3]
    labels = {
        ("1", "d0"): {"action": "accept", "box": box, "clue": "fr-a"},
        # An accept from before labels stored the clue says nothing.
        ("1", "d1"): {"action": "accept", "box": box},
        ("1", "d2"): {"action": "relabel", "box": box, "clue": "in-b"},
        ("1", "d3"): {"action": "unknown", "box": box},
        # Labelled when d4 was another object.
        ("1", "d4"): {"action": "reject", "box": [0.7, 0.7, 0.8, 0.8]},
    }
    samples = labelled(scored, labels, candidates)
    assert [(s.truth, s.scores) for s in samples] == [
        ("fr-a", 0),
        ("in-b", 2),
        (None, 3),
    ]


def test_sweep_shows_what_stricter_settings_trade():
    options = [
        Candidate(None, NONE, TEXT),
        Candidate("fr-a", NONE, TEXT),
        Candidate("fr-b", NONE, TEXT),
    ]
    samples = [
        Sample("bollard", "fr-a", options, np.array([0.0, 1.0, 0.0])),
        # A close call between the two clues: about 62% for fr-a.
        Sample("bollard", "fr-a", options, np.array([0.0, 0.51, 0.5])),
        # Not a clue, but it looks exactly like one.
        Sample("bollard", None, options, np.array([0.0, 0.9, 0.0])),
    ]
    text = sweep(samples, SETTINGS)
    rows = {tuple(line.split()[:2]): line.split()[2:] for line in text.splitlines()}
    assert rows[("0.5", "0.0")] == ["2", "1", "0"]
    assert rows[("0.5", "0.1")] == ["2", "1", "0", "(current)"]
    assert rows[("0.75", "0.0")] == ["1", "1", "1"]
