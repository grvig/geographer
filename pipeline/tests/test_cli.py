import pytest

from geographer_pipeline import __version__
from geographer_pipeline.__main__ import main


def test_version_flag_prints_version(capsys):
    with pytest.raises(SystemExit) as exit_info:
        main(["--version"])
    assert exit_info.value.code == 0
    assert __version__ in capsys.readouterr().out


def test_no_command_prints_help_and_fails(capsys):
    assert main([]) == 1
    assert "usage:" in capsys.readouterr().out


def test_index_rejects_unknown_country_before_any_request(capsys):
    assert main(["index", "IN", "ZZ"]) == 2
    assert "Unknown country code" in capsys.readouterr().out


@pytest.mark.parametrize("command", ["detect", "match", "outline", "export", "run"])
def test_area_commands_reject_unknown_areas(capsys, command):
    assert main([command, "atlantis"]) == 2
    assert "Unknown area atlantis" in capsys.readouterr().out


def test_curate_serves_on_localhost_only(monkeypatch, capsys):
    import uvicorn

    calls = []
    monkeypatch.setattr(uvicorn, "run", lambda app, **options: calls.append(options))
    assert main(["curate", "--port", "9000"]) == 0
    assert calls[0]["host"] == "127.0.0.1"
    assert calls[0]["port"] == 9000
    assert "/curate" in capsys.readouterr().out


def test_run_does_each_stage_in_order_and_stops_at_a_failure(monkeypatch):
    from geographer_pipeline import __main__ as cli

    done = []
    monkeypatch.setattr(cli, "run_detect", lambda args: done.append("detect") or 0)
    monkeypatch.setattr(cli, "run_match", lambda args: done.append("match") or 1)
    monkeypatch.setattr(cli, "run_export", lambda args: done.append("export") or 0)
    assert main(["run", "saulieu"]) == 1
    assert done == ["detect", "match"]
