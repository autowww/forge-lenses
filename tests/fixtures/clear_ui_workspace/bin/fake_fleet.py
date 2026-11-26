#!/usr/bin/env python3
"""Fake Forge Fleet endpoint for the clear UI fixture Studio. Loopback only, in memory, no side effects.

    python3 fake_fleet.py --port 17562

Answers the calls ``lenses.deploy_orchestrator.fleet_deploy_client`` makes:

    GET  /v1/health
    GET  /v1/flows                                   two fixture flows
    GET  /v1/flows/<flow_id>
    POST /v1/flows/submit                            queues a job, returns {ok, job_id}
    GET  /v1/jobs/<job_id>                           the job's current state
    GET  /v1/managed-services/<id>/maintenance-status
    GET  /v1/admin/app-deployments/<id>

Test control (never called by product code):

    POST /_test/jobs/<job_id>   {"state": "running" | "succeeded" | "failed" | "rolled_back"}
    POST /_test/next-submit     {"status": 409}      make the next submit fail with that status
    GET  /_test/requests                             every request received, in order
    POST /_test/reset

A job never advances by itself: a release can only reach "complete" when a test sets the job state,
which is how the specs prove that Studio does not invent a completed rollout.
"""

from __future__ import annotations

import argparse
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

FLOWS = {
    "fixture-rollout": {"id": "fixture-rollout", "title": "Fixture rollout", "steps": ["build", "deploy", "verify"]},
    "fixture-rollback": {"id": "fixture-rollback", "title": "Fixture rollback", "steps": ["rollback", "verify"]},
}


class State:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.reset()

    def reset(self) -> None:
        self.jobs: dict[str, dict[str, Any]] = {}
        self.requests: list[dict[str, Any]] = []
        self.next_submit_status = 0
        self.counter = 0


STATE = State()


class Handler(BaseHTTPRequestHandler):
    server_version = "FakeFleet/1"

    def log_message(self, fmt: str, *args: Any) -> None:  # keep the service journal quiet
        return

    def _send(self, code: int, body: dict[str, Any]) -> None:
        raw = json.dumps(body).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if not length:
            return {}
        try:
            doc = json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return {}
        return doc if isinstance(doc, dict) else {}

    def _record(self, body: dict[str, Any] | None) -> None:
        if self.path.startswith("/_test/"):
            return
        STATE.requests.append({"method": self.command, "path": self.path, "body": body})

    def do_GET(self) -> None:  # noqa: N802
        path = self.path.split("?", 1)[0].rstrip("/")
        with STATE.lock:
            self._record(None)
            if path == "/v1/health":
                return self._send(200, {"ok": True, "service": "fake-fleet"})
            if path == "/v1/flows":
                return self._send(200, {"ok": True, "flows": list(FLOWS.values())})
            if path.startswith("/v1/flows/"):
                flow = FLOWS.get(path.rsplit("/", 1)[1])
                return self._send(200, {"ok": True, "flow": flow}) if flow else self._send(404, {"ok": False, "error": "flow_not_found"})
            if path.startswith("/v1/jobs/"):
                job = STATE.jobs.get(path.rsplit("/", 1)[1])
                return self._send(200, {"ok": True, **job}) if job else self._send(404, {"ok": False, "error": "job_not_found"})
            if path.startswith("/v1/managed-services/") and path.endswith("/maintenance-status"):
                active = any(j["state"] in ("queued", "running") for j in STATE.jobs.values())
                return self._send(200, {"ok": True, "maintenance": active, "state": "rolling" if active else "idle"})
            if path.startswith("/v1/admin/app-deployments/"):
                return self._send(200, {"ok": True, "service_id": path.rsplit("/", 1)[1], "status": "running"})
            if path == "/_test/requests":
                return self._send(200, {"ok": True, "requests": STATE.requests})
        self._send(404, {"ok": False, "error": "not_found"})

    def do_POST(self) -> None:  # noqa: N802
        path = self.path.split("?", 1)[0].rstrip("/")
        body = self._body()
        with STATE.lock:
            self._record(body)
            if path == "/v1/flows/submit":
                if STATE.next_submit_status:
                    code, STATE.next_submit_status = STATE.next_submit_status, 0
                    return self._send(code, {"ok": False, "error": "rollout_in_progress" if code == 409 else "fleet_error"})
                STATE.counter += 1
                job_id = f"job-{STATE.counter:04d}"
                STATE.jobs[job_id] = {
                    "job_id": job_id,
                    "id": job_id,
                    "state": "queued",
                    "flow_id": str(body.get("flow_id") or ""),
                    "inputs": body.get("inputs") or {},
                }
                return self._send(200, {"ok": True, "job_id": job_id, "state": "queued"})
            if path.startswith("/_test/jobs/"):
                job = STATE.jobs.get(path.rsplit("/", 1)[1])
                if not job:
                    return self._send(404, {"ok": False, "error": "job_not_found"})
                job["state"] = str(body.get("state") or job["state"])
                return self._send(200, {"ok": True, **job})
            if path == "/_test/next-submit":
                STATE.next_submit_status = int(body.get("status") or 0)
                return self._send(200, {"ok": True})
            if path == "/_test/reset":
                STATE.reset()
                return self._send(200, {"ok": True})
        self._send(404, {"ok": False, "error": "not_found"})


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=17562)
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
