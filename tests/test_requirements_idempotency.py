"""Idempotency-Key check, fingerprint and answer store."""

from __future__ import annotations

import json
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import pytest

from lenses.requirements.idempotency import (
    IdempotencyRefused,
    check_key,
    fingerprint,
    run_once,
    store_path,
)

FIXED = datetime(2026, 11, 27, 10, 0, 0, tzinfo=timezone.utc)
ACTOR = "local-dev@lenses.loopback"
ROUTE = "/requirements/alpha:M1E3/plan/approve"
_REQUIRED = "This action needs an Idempotency-Key header."
_INVALID = (
    "The Idempotency-Key header must be 8 to 128 letters, digits, dots, "
    "underscores, colons or hyphens."
)
_REUSED = "This Idempotency-Key was already used for a different request."


def test_check_key_returns_a_good_key() -> None:
    long_key = "a" * 128
    example = "req:alpha.M1E3_plan-approve:0001"
    assert check_key("abcd1234") == "abcd1234"
    assert check_key(long_key) == long_key
    assert check_key(example) == example


def test_a_missing_key_is_required() -> None:
    for value in (None, ""):
        with pytest.raises(IdempotencyRefused) as caught:
            check_key(value)
        refused = caught.value
        assert refused.status == 400
        assert refused.error == "idempotency_key_required"
        assert refused.detail == _REQUIRED
        assert refused.as_body() == {
            "ok": False,
            "error": "idempotency_key_required",
            "detail": _REQUIRED,
        }


def test_a_malformed_key_is_invalid() -> None:
    cases = (
        "short",
        "a" * 129,
        "has space 1234",
        "ключ-ключ-ключ",
        "abcd1234\n",
        12345678,
    )
    for value in cases:
        with pytest.raises(IdempotencyRefused) as caught:
            check_key(value)
        refused = caught.value
        assert refused.status == 400
        assert refused.error == "invalid_idempotency_key"
        assert refused.detail == _INVALID


def test_fingerprint_ignores_key_order_and_sees_every_part() -> None:
    body = {"a": 1, "b": 2}
    first = fingerprint(ACTOR, ROUTE, body)
    second = fingerprint(ACTOR, ROUTE, {"b": 2, "a": 1})
    assert first == second
    assert len(first) == 64
    assert first == first.lower()
    assert all(character in "0123456789abcdef" for character in first)
    assert fingerprint("other-actor", ROUTE, body) != first
    assert fingerprint(ACTOR, ROUTE + "/other", body) != first
    assert fingerprint(ACTOR, ROUTE, {"a": 1, "b": 3}) != first


def test_first_call_runs_the_action_and_stores_the_answer(tmp_path: Path) -> None:
    calls = {"n": 0}
    body = {"ok": True, "note": "done"}
    key = "abcd1234"
    request = fingerprint(ACTOR, ROUTE, {"a": 1})

    def action() -> tuple[int, dict[str, object]]:
        calls["n"] += 1
        return 200, body

    status, returned, replayed = run_once(tmp_path, key, request, action, now=FIXED)
    assert (status, returned, replayed) == (200, body, False)
    assert calls["n"] == 1
    path = store_path(tmp_path, key)
    assert path.is_file()
    relative = path.relative_to(tmp_path).as_posix()
    assert relative.startswith(".lenses-local/requirements-idempotency/")
    stored = json.loads(path.read_text(encoding="utf-8"))
    assert stored["fingerprint"] == request
    assert stored["status"] == 200
    assert stored["body"] == body
    assert stored["created_at"] == "2026-11-27T10:00:00Z"


def test_the_key_is_not_written_to_disk(tmp_path: Path) -> None:
    key = "secret-key-000001"
    request = fingerprint(ACTOR, ROUTE, {"a": 1})

    def action() -> tuple[int, dict[str, bool]]:
        return 200, {"ok": True}

    run_once(tmp_path, key, request, action, now=FIXED)
    needle = key.encode("utf-8")
    for path in tmp_path.rglob("*"):
        assert key not in path.name
        if path.is_file():
            assert needle not in path.read_bytes()


def test_replay_returns_the_stored_answer_and_runs_nothing(tmp_path: Path) -> None:
    body = {"ok": True, "n": 1}
    key = "replay-key-01"
    request = fingerprint(ACTOR, ROUTE, body)

    def first() -> tuple[int, dict[str, object]]:
        return 200, body

    status, returned, replayed = run_once(tmp_path, key, request, first, now=FIXED)
    assert (status, returned, replayed) == (200, body, False)

    def second() -> tuple[int, dict[str, object]]:
        raise AssertionError("action must not run")

    again_status, again_body, again_replayed = run_once(
        tmp_path, key, request, second, now=FIXED
    )
    assert (again_status, again_replayed) == (200, True)
    assert again_body == returned


def test_a_refusal_below_500_is_replayed(tmp_path: Path) -> None:
    body = {"ok": False, "error": "stale_revision"}
    key = "refusal-key-1"
    request = fingerprint(ACTOR, ROUTE, {})
    calls = {"n": 0}

    def action() -> tuple[int, dict[str, object]]:
        calls["n"] += 1
        return 409, body

    assert run_once(tmp_path, key, request, action, now=FIXED) == (409, body, False)
    assert run_once(tmp_path, key, request, action, now=FIXED) == (409, body, True)
    assert calls["n"] == 1
    stored = json.loads(store_path(tmp_path, key).read_text(encoding="utf-8"))
    assert stored["status"] == 409
    assert stored["body"] == body


def test_a_server_error_is_not_stored(tmp_path: Path) -> None:
    body = {"ok": False, "error": "boom"}
    key = "server-error-1"
    request = fingerprint(ACTOR, ROUTE, {})
    calls = {"n": 0}

    def action() -> tuple[int, dict[str, object]]:
        calls["n"] += 1
        return 500, body

    status, returned, replayed = run_once(tmp_path, key, request, action, now=FIXED)
    assert (status, returned, replayed) == (500, body, False)
    assert not store_path(tmp_path, key).exists()
    run_once(tmp_path, key, request, action, now=FIXED)
    assert calls["n"] == 2
    assert not store_path(tmp_path, key).exists()


def test_an_action_that_raises_stores_nothing(tmp_path: Path) -> None:
    key = "raises-key-001"
    request = fingerprint(ACTOR, ROUTE, {})
    calls = {"n": 0}

    def boom() -> tuple[int, dict[str, object]]:
        calls["n"] += 1
        raise RuntimeError("failed")

    with pytest.raises(RuntimeError, match="failed"):
        run_once(tmp_path, key, request, boom, now=FIXED)
    assert not store_path(tmp_path, key).exists()

    def ok() -> tuple[int, dict[str, bool]]:
        calls["n"] += 1
        return 200, {"ok": True}

    status, body, replayed = run_once(tmp_path, key, request, ok, now=FIXED)
    assert (status, body, replayed) == (200, {"ok": True}, False)
    assert calls["n"] == 2


def test_a_body_that_is_not_json_is_an_error_and_is_not_stored(tmp_path: Path) -> None:
    key = "not-json-key1"
    request = fingerprint(ACTOR, ROUTE, {})

    def action() -> tuple[int, dict[str, object]]:
        return 200, {"x": object()}

    with pytest.raises(ValueError):
        run_once(tmp_path, key, request, action, now=FIXED)
    assert not store_path(tmp_path, key).exists()


def test_the_same_key_for_another_request_is_refused(tmp_path: Path) -> None:
    key = "reused-key-001"
    first_request = fingerprint(ACTOR, ROUTE, {"a": 1})
    other_request = fingerprint(ACTOR, ROUTE, {"a": 2})

    def first() -> tuple[int, dict[str, bool]]:
        return 200, {"ok": True}

    run_once(tmp_path, key, first_request, first, now=FIXED)
    called = {"n": 0}

    def second() -> tuple[int, dict[str, bool]]:
        called["n"] += 1
        return 200, {"ok": False}

    with pytest.raises(IdempotencyRefused) as caught:
        run_once(tmp_path, key, other_request, second, now=FIXED)
    refused = caught.value
    assert refused.status == 422
    assert refused.error == "idempotency_key_reused"
    assert refused.detail == _REUSED
    assert called["n"] == 0


def test_different_keys_keep_different_answers(tmp_path: Path) -> None:
    request = fingerprint(ACTOR, ROUTE, {"a": 1})
    key_a = "key-alpha-0001"
    key_b = "key-beta-00002"
    body_a = {"ok": True, "which": "a"}
    body_b = {"ok": True, "which": "b"}

    def action_a() -> tuple[int, dict[str, object]]:
        return 200, body_a

    def action_b() -> tuple[int, dict[str, object]]:
        return 200, body_b

    assert run_once(tmp_path, key_a, request, action_a, now=FIXED) == (200, body_a, False)
    assert run_once(tmp_path, key_b, request, action_b, now=FIXED) == (200, body_b, False)

    def fail() -> tuple[int, dict[str, object]]:
        raise AssertionError("must replay")

    assert run_once(tmp_path, key_a, request, fail, now=FIXED) == (200, body_a, True)
    assert run_once(tmp_path, key_b, request, fail, now=FIXED) == (200, body_b, True)


def test_concurrent_calls_with_one_key_run_the_action_once(tmp_path: Path) -> None:
    key = "concurrent-key1"
    request = fingerprint(ACTOR, ROUTE, {"a": 1})
    body = {"ok": True, "shared": 1}
    calls = {"n": 0}
    count_lock = threading.Lock()
    results: list[tuple[int, dict[str, object], bool]] = []
    errors: list[BaseException] = []
    bucket = threading.Lock()

    def action() -> tuple[int, dict[str, object]]:
        with count_lock:
            calls["n"] += 1
        time.sleep(0.05)
        return 200, body

    def worker() -> None:
        try:
            result = run_once(tmp_path, key, request, action, now=FIXED)
        except BaseException as exc:
            with bucket:
                errors.append(exc)
            return
        with bucket:
            results.append(result)

    threads = [threading.Thread(target=worker) for _ in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert errors == []
    assert calls["n"] == 1
    assert len(results) == 8
    assert sum(item[2] is False for item in results) == 1
    assert sum(item[2] is True for item in results) == 7
    assert all(item[1] == body for item in results)


def test_a_damaged_store_file_is_treated_as_absent(tmp_path: Path) -> None:
    key = "damaged-key-01"
    request = fingerprint(ACTOR, ROUTE, {"a": 1})
    path = store_path(tmp_path, key)
    calls = {"n": 0}

    def plant(text: str) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def action(marker: int) -> tuple[int, dict[str, object]]:
        calls["n"] += 1
        return 200, {"ok": True, "repaired": marker}

    plant("not json")
    status, returned, replayed = run_once(
        tmp_path, key, request, lambda: action(1), now=FIXED
    )
    assert (status, returned, replayed) == (200, {"ok": True, "repaired": 1}, False)
    stored = json.loads(path.read_text(encoding="utf-8"))
    assert stored["status"] == 200
    assert stored["body"] == {"ok": True, "repaired": 1}

    plant("[1, 2]")
    status, returned, replayed = run_once(
        tmp_path, key, request, lambda: action(2), now=FIXED
    )
    assert (status, returned, replayed) == (200, {"ok": True, "repaired": 2}, False)
    stored = json.loads(path.read_text(encoding="utf-8"))
    assert stored["body"] == {"ok": True, "repaired": 2}
    assert calls["n"] == 2


def test_there_is_no_memory_cache(tmp_path: Path) -> None:
    key = "no-cache-key01"
    request = fingerprint(ACTOR, ROUTE, {"a": 1})
    calls = {"n": 0}

    def action() -> tuple[int, dict[str, object]]:
        calls["n"] += 1
        return 200, {"ok": True, "n": calls["n"]}

    first_status, first_body, first_replayed = run_once(
        tmp_path, key, request, action, now=FIXED
    )
    assert first_replayed is False
    assert first_status == 200
    assert first_body == {"ok": True, "n": 1}
    store_path(tmp_path, key).unlink()
    status, body, replayed = run_once(tmp_path, key, request, action, now=FIXED)
    assert (status, body, replayed) == (200, {"ok": True, "n": 2}, False)
    assert calls["n"] == 2
