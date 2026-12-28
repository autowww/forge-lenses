"""Compile a campaign YAML into an ordered run plan."""

from __future__ import annotations

from typing import Any


def build_plan(
    catalog: dict[str, Any],
    scan: dict[str, Any],
    *,
    campaign_id: str = "workspace-cleanup",
) -> dict[str, Any]:
    campaigns = catalog.get("campaigns") or {}
    camp = campaigns.get(campaign_id)
    if not isinstance(camp, dict):
        return {"ok": False, "error": "unknown_campaign", "campaign_id": campaign_id}
    skip = set(catalog.get("skip_procedures") or [])
    procedures = catalog.get("procedures") or {}
    steps: list[dict[str, Any]] = []
    blockers: list[str] = []
    dirty_names = {
        r["name"]
        for r in scan.get("repos") or []
        if r.get("ship_dirty", r.get("dirty")) and not r.get("parked")
    }
    for proc_id in camp.get("steps") or []:
        pid = str(proc_id)
        if pid in skip:
            steps.append(
                {
                    "id": pid,
                    "title": pid,
                    "status": "skipped",
                    "skip_reason": "overlay_skip",
                }
            )
            continue
        proc = procedures.get(pid) or {}
        pre = proc.get("preconditions") or {}
        require_clean = [str(x) for x in (pre.get("require_clean_repos") or [])]
        dirty_block = [name for name in require_clean if name in dirty_names]
        step = {
            "id": pid,
            "title": proc.get("title") or pid,
            "summary": proc.get("summary") or "",
            "kind": proc.get("kind"),
            "confirm_required": bool(proc.get("confirm_required")),
            "dry_run_supported": bool(proc.get("dry_run_supported")),
            "on_fault": proc.get("on_fault") or "stop",
            "status": "pending",
            "blocked": bool(dirty_block),
            "block_reason": (
                "dirty_precondition:" + ",".join(dirty_block) if dirty_block else ""
            ),
        }
        if dirty_block and proc.get("kind") == "deploy":
            blockers.append(f"{pid} blocked by dirty {', '.join(dirty_block)}")
        steps.append(step)
    return {
        "ok": True,
        "campaign_id": campaign_id,
        "title": camp.get("title") or campaign_id,
        "summary": camp.get("summary") or "",
        "steps": steps,
        "blockers": blockers,
        "scan_summary": scan.get("summary") or {},
    }
