import numpy as np

from geographer_pipeline.eval.run import (
    Result,
    Sample,
    judge,
    probe_sweep,
    report,
    score_examples,
    sweep,
    weight_sweep,
)
from geographer_pipeline.match.examples import (
    Example,
    label_examples,
    reference_examples,
)
from geographer_pipeline.match.references import Candidate
from geographer_pipeline.match.settings import Settings

# Visual only, so the test doesn't depend on descriptions.
SETTINGS = Settings("m", "p", 1.0, 0.02, 0.5, 0.5, 0.1)
NONE = np.zeros((0, 0), dtype=np.float32)
TEXT = np.zeros((1, 2), dtype=np.float32)


def unit(angle):
    return np.array([np.cos(angle), np.sin(angle)], dtype=np.float32)


def photo(creator, day):
    return {"creator": creator, "captured_at": day}


def test_each_reference_is_matched_without_its_own_drive():
    # fr-bollard has photos from two drives. in-bollard's two are from the same
    # one, so nothing is left once that drive is held out.
    french = [photo("ann", "2020-01-01"), photo("bob", "2020-01-01")]
    indian = [photo("cy", "2021-05-05"), photo("cy", "2021-05-05")]
    candidates = {
        "bollard": [
            Candidate(None, NONE, TEXT),
            Candidate("fr-bollard", np.stack([unit(0), unit(0.05)]), TEXT, french),
            Candidate("in-bollard", np.stack([unit(1.5), unit(1.5)]), TEXT, indian),
        ]
    }
    examples = reference_examples(candidates)
    results = judge(score_examples(examples, candidates, SETTINGS), SETTINGS)
    assert [(r.truth, r.predicted) for r in results] == [
        ("fr-bollard", "fr-bollard"),
        ("fr-bollard", "fr-bollard"),
        ("in-bollard", None),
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


def test_labelled_objects_are_matched_without_their_own_drive():
    # Photo 2 is a reference itself, and was taken on the same drive as photo 1.
    own = {"mapillary_image_id": "2", **photo("ann", "1970-01-01")}
    other = {"mapillary_image_id": "9", **photo("bob", "1970-01-01")}
    candidates = {
        "bollard": [
            Candidate(None, NONE, TEXT),
            Candidate("fr-a", np.stack([unit(0), unit(1.5)]), TEXT, [own, other]),
        ]
    }
    shape = '{"type": "rect", "coords": [0.1, 0.1, 0.2, 0.3]}'

    def found(image_id, detection_id):
        row = {"image_id": image_id, "id": detection_id, "category": "bollard"}
        taken = {"creator": "ann", "captured_at": 0, "shape": shape}
        return {**row, **taken}, [unit(0)]

    box = [0.1, 0.1, 0.2, 0.3]
    labels = {
        ("1", "d1"): {"action": "accept", "box": box, "clue": "fr-a"},
        # An accept from before labels stored the clue says nothing.
        ("1", "d2"): {"action": "accept", "box": box},
        ("1", "d3"): {"action": "unknown", "box": box},
        # Labelled when d4 was another object.
        ("1", "d4"): {"action": "reject", "box": [0.7, 0.7, 0.8, 0.8]},
        ("2", "d1"): {"action": "accept", "box": box, "clue": "fr-a"},
    }
    examples = label_examples([found(*key) for key in labels], labels, candidates)
    samples = score_examples(examples, candidates, SETTINGS)
    assert [sample.truth for sample in samples] == ["fr-a", None]
    # Only bob's photo is left to compare with, and it looks nothing like it.
    assert samples[0].scores[1] < 0.1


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


def test_classifiers_are_judged_on_drives_they_have_not_seen():
    def drive(creator, truth, x, count=15):
        return [
            Example("sign-back", truth, (creator, "2020-01-01"), [unit(x)])
            for _ in range(count)
        ]

    examples = drive("ann", "br-a", 0) + drive("bob", "br-a", 0.1)
    examples += drive("cy", None, 3) + drive("dee", None, 2.9)
    # One drive's plain backs look just like the clue.
    examples += drive("eve", None, 0, count=2)
    rows = [line.split() for line in probe_sweep(examples).splitlines()]
    assert rows[1] == ["sign-back", "0.5", "60", "2", "0"]
    # A single clue drive leaves nothing to learn from once it is held out.
    assert len(probe_sweep(drive("ann", "br-a", 0)).splitlines()) == 1


def test_weight_sweep_rescores_photos_against_descriptions():
    # fr-a looks like the crop; fr-b's description reads like it.
    others = [photo("bob", "1970-01-01")]
    candidates = {
        "bollard": [
            Candidate(None, NONE, TEXT),
            Candidate("fr-a", np.stack([unit(0.3)]), np.stack([unit(1.5)]), others),
            Candidate("fr-b", np.stack([unit(1.2)]), np.stack([unit(0)]), others),
        ]
    }
    examples = [Example("bollard", "fr-a", ("ann", "1970-01-01"), [unit(0)])]
    text = weight_sweep(examples, candidates, SETTINGS)
    rows = {tuple(line.split()[:2]): line.split()[2:] for line in text.splitlines()}
    assert rows[("1.0", "0.02")] == ["1", "0", "0", "(current)"]
    assert rows[("0.5", "0.02")] == ["0", "1", "0"]
