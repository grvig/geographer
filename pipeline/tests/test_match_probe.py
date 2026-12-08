import numpy as np

from geographer_pipeline.match.examples import Example
from geographer_pipeline.match.probe import MIN_EXAMPLES, train_probe


def examples(truth, x, y, count=MIN_EXAMPLES):
    # A little spread, so the classifier has something to average.
    made = []
    for n in range(count):
        vector = np.array([x, y + 0.01 * n], dtype=np.float32)
        made.append(Example("sign-back", truth, ("ann", "2020-01-01"), [vector]))
    return made


BLACK = examples("br-black", 1, 0)
GREY = examples(None, -1, 0)


def test_names_the_clue_it_learned_and_abstains_on_the_rest():
    probe = train_probe(BLACK + GREY, 0.8)
    match = probe.match(np.array([1, 0.1], dtype=np.float32))
    assert match.clue == "br-black"
    assert match.confidence > 0.9
    assert match.alternatives == []
    assert probe.match(np.array([-1, 0.1], dtype=np.float32)).clue is None
    # Halfway between the two it has an idea, but doesn't name it.
    unsure = probe.match(np.array([0, 0.1], dtype=np.float32))
    assert unsure.clue is None
    assert unsure.alternatives[0][0] == "br-black"


def test_needs_enough_examples_of_a_clue_and_of_something_else():
    assert train_probe(BLACK, 0.8) is None
    assert train_probe(BLACK[1:] + GREY, 0.8) is None
    rare = examples("fr-green", 0, 5, count=3)
    probe = train_probe(BLACK + GREY + rare, 0.8)
    assert list(probe.model.classes_) == ["", "br-black"]
