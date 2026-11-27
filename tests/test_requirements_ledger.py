"""Append-only event ledger for one requirement."""

from __future__ import annotations

import threading
from datetime import datetime, timezone
from pathlib import Path

import pytest

from lenses.requirements.ledger import (
    append_event,
    find_by_idempotency_key,
    ledger_path,
    read_events,
)

KEY = "alpha:M1E3"
ACTOR = "local-dev@lenses.loopback"
EVENT_FIELDS = frozenset(
    {
        "seq",
        "ts",
        "type",
        "actor",
        "key",
        "requirement_revision",
        "plan_revision",
        "run_id",
        "commit",
        "correlation_id",
        "idempotency_key",
        "payload",
    }
)
FIXED = datetime(2026, 11, 27, 10, 0, 0, tzinfo=timezone.utc)


def _append(workspace: Path, key: str = KEY, **kwargs: object):
    kwargs.setdefault("type", "plan.approved")
    kwargs.setdefault("actor", ACTOR)
    return append_event(workspace, key, **kwargs)


def test_first_event_has_seq_one_and_every_field(tmp_path: Path) -> None:
    event = append_event(
        tmp_path,
        KEY,
        type="plan.approved",
        actor=ACTOR,
        requirement_revision="req-rev",
        plan_revision="plan-rev",
        run_id="run-1",
        commit="abc123",
        correlation_id="corr-1",
        idempotency_key="idem-1",
        payload={"note": "ok"},
        now=FIXED,
    )
    assert event == read_events(tmp_path, KEY)[0]
    assert event["seq"] == 1
    assert event["ts"] == "2026-11-27T10:00:00Z"
    assert set(event) == EVENT_FIELDS
    assert event["type"] == "plan.approved"
    assert event["actor"] == ACTOR
    assert event["key"] == KEY
    assert event["requirement_revision"] == "req-rev"
    assert event["plan_revision"] == "plan-rev"
    assert event["run_id"] == "run-1"
    assert event["commit"] == "abc123"
    assert event["correlation_id"] == "corr-1"
    assert event["idempotency_key"] == "idem-1"
    assert event["payload"] == {"note": "ok"}


def test_naive_now_is_taken_as_utc(tmp_path: Path) -> None:
    event = _append(tmp_path, now=datetime(2026, 11, 27, 10, 0, 0))
    assert event["ts"] == "2026-11-27T10:00:00Z"


def test_seq_grows_by_one_per_ledger(tmp_path: Path) -> None:
    seqs = [_append(tmp_path, KEY)["seq"] for _ in range(3)]
    assert seqs == [1, 2, 3]
    assert _append(tmp_path, "alpha:M1E4")["seq"] == 1
    assert _append(tmp_path, "beta:M1E3")["seq"] == 1


def test_file_lives_under_lenses_local_with_upper_epic_id(tmp_path: Path) -> None:
    event = _append(tmp_path, "alpha:m1e3")
    root = tmp_path / ".lenses-local"
    files = sorted(
        path.relative_to(root).as_posix() for path in root.rglob("*") if path.is_file()
    )
    assert files == ["requirements/alpha/M1E3.events.jsonl"]
    assert event["key"] == "alpha:M1E3"


def test_earlier_bytes_are_unchanged_after_an_append(tmp_path: Path) -> None:
    _append(tmp_path)
    _append(tmp_path)
    path = ledger_path(tmp_path, KEY)
    before = path.read_bytes()
    _append(tmp_path)
    assert path.read_bytes().startswith(before)


def test_one_event_is_one_line(tmp_path: Path) -> None:
    payload = {"note": "first\nsecond", "name": "Zoë"}
    event = _append(tmp_path, payload=payload)
    assert event["payload"] == payload
    assert read_events(tmp_path, KEY)[0]["payload"] == payload
    raw = ledger_path(tmp_path, KEY).read_bytes()
    assert raw.endswith(b"\n")
    lines = raw.split(b"\n")
    assert lines[-1] == b""
    assert len(lines) - 1 == 1
    assert "Zoë".encode() in raw


def test_invalid_key_writes_nothing(tmp_path: Path) -> None:
    for key in (
        "M1E3",
        "alpha:",
        "../alpha:M1E3",
        "alpha/x:M1E3",
        ".hidden:M1E3",
        "alpha:M1E3:x",
    ):
        with pytest.raises(ValueError):
            append_event(tmp_path, key, type="plan.approved", actor=ACTOR)
        with pytest.raises(ValueError):
            read_events(tmp_path, key)
        with pytest.raises(ValueError):
            ledger_path(tmp_path, key)
        assert list(tmp_path.iterdir()) == []


def test_bad_event_writes_nothing(tmp_path: Path) -> None:
    cases = (
        {"type": "", "actor": ACTOR},
        {"type": "approved", "actor": ACTOR},
        {"type": "Plan.Approved", "actor": ACTOR},
        {"type": "plan.", "actor": ACTOR},
        {"type": "plan.approved", "actor": ""},
        {"type": "plan.approved", "actor": ACTOR, "payload": [1]},
        {"type": "plan.approved", "actor": ACTOR, "payload": {"x": object()}},
    )
    for kwargs in cases:
        with pytest.raises(ValueError):
            append_event(tmp_path, KEY, **kwargs)
        assert list(tmp_path.iterdir()) == []


def test_reading_creates_nothing(tmp_path: Path) -> None:
    assert read_events(tmp_path, KEY) == []
    assert find_by_idempotency_key(tmp_path, KEY, "k-1") is None
    assert list(tmp_path.iterdir()) == []


def test_damaged_line_is_skipped_and_append_continues(tmp_path: Path) -> None:
    first = _append(tmp_path, now=FIXED)
    path = ledger_path(tmp_path, KEY)
    with path.open("ab") as handle:
        handle.write(b'{"seq": 2, "type": "pl')
    assert read_events(tmp_path, KEY) == [first]
    before = path.read_bytes()
    second = _append(tmp_path)
    assert second["seq"] == 2
    raw = path.read_bytes()
    assert raw.startswith(before)
    assert len(raw.splitlines()) == 3
    assert read_events(tmp_path, KEY) == [first, second]


def test_lines_that_are_not_events_are_skipped(tmp_path: Path) -> None:
    path = ledger_path(tmp_path, KEY)
    path.parent.mkdir(parents=True)
    path.write_text(
        '[1, 2]\n"text"\n{"type": "x.y"}\n{"seq": "7"}\n',
        encoding="utf-8",
    )
    assert read_events(tmp_path, KEY) == []
    event = _append(tmp_path)
    assert event["seq"] == 1


def test_concurrent_appends_keep_every_event(tmp_path: Path) -> None:
    errors: list[BaseException] = []

    def worker() -> None:
        try:
            for index in range(25):
                _append(tmp_path, payload={"i": index})
        except BaseException as exc:
            errors.append(exc)

    threads = [threading.Thread(target=worker) for _ in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert errors == []
    events = read_events(tmp_path, KEY)
    assert [event["seq"] for event in events] == list(range(1, 201))


def test_find_by_idempotency_key(tmp_path: Path) -> None:
    _append(tmp_path, idempotency_key="k-1")
    _append(tmp_path, idempotency_key="k-2")
    _append(tmp_path, idempotency_key="k-1")
    found_first = find_by_idempotency_key(tmp_path, KEY, "k-1")
    found_second = find_by_idempotency_key(tmp_path, KEY, "k-2")
    assert found_first is not None and found_first["seq"] == 1
    assert found_second is not None and found_second["seq"] == 2
    assert find_by_idempotency_key(tmp_path, KEY, "missing") is None
    assert find_by_idempotency_key(tmp_path, KEY, "") is None
