from test_detect_run import FakeClient

from geographer_pipeline.areas import AnalysisArea
from geographer_pipeline.detect.preview import HEIGHT, WIDTH, preview_area


def test_shows_a_photo_from_the_picked_drive():
    area = AnalysisArea("test", "FR", [3.9, 46.9, 4.1, 47.1], limit=1)
    sheet, lines = preview_area(FakeClient(), area, {})
    assert lines[0].endswith("1 picked")
    assert len(lines) == 2
    assert "2023-11-14, 11" in lines[1]
    assert sheet.getpixel((WIDTH // 2, HEIGHT // 2)) != (255, 255, 255)
