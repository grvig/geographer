"""Matching settings from pipeline/matching.yaml."""

from dataclasses import dataclass, field
from pathlib import Path

import yaml

SETTINGS_FILE = Path(__file__).resolve().parents[2] / "matching.yaml"


@dataclass(frozen=True)
class Settings:
    model: str
    pretrained: str
    weight: float
    temperature: float
    none_visual: float
    threshold: float
    margin: float
    # Categories matched by a classifier, and the confidence it has to reach.
    probes: dict[str, float] = field(default_factory=dict)
    # none_visual for scene clues: any road's ground looks fairly like another's.
    scene_none_visual: float = 0.80
    # weight for scene clues, whose reference photos count for more than objects'.
    scene_weight: float = 0.65


def load_settings(path: Path = SETTINGS_FILE) -> Settings:
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    settings = Settings(**data)
    names = ["weight", "none_visual", "threshold", "margin"]
    for name in names + ["scene_none_visual", "scene_weight"]:
        value = getattr(settings, name)
        if not 0 <= value <= 1:
            raise ValueError(
                f"{path.name}: {name} must be between 0 and 1, not {value}"
            )
    for category, value in settings.probes.items():
        if not 0 <= value <= 1:
            raise ValueError(
                f"{path.name}: probes.{category} must be between 0 and 1, not {value}"
            )
    if settings.temperature <= 0:
        raise ValueError(f"{path.name}: temperature must be above 0")
    return settings
