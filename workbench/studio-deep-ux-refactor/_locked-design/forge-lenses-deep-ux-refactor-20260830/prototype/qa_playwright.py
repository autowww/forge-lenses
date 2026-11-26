#!/usr/bin/env python3
"""Render and smoke-test the offline Forge Lenses UX reference prototype."""
from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

from playwright.sync_api import Browser, Page, sync_playwright

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "screenshots"
REPORT = ROOT.parent / "validation-results.json"
INDEX_HTML = (ROOT / "index.html").read_text(encoding="utf-8")
INDEX_HTML = INDEX_HTML.replace('<link rel="stylesheet" href="styles.css">', '')
INDEX_HTML = INDEX_HTML.replace('<script src="app.js"></script>', '')
STYLES = (ROOT / "styles.css").read_text(encoding="utf-8")
SCRIPT = (ROOT / "app.js").read_text(encoding="utf-8")
ROUTES = [
    "home",
    "work-plan",
    "work-boards",
    "work-timeline",
    "work-matrix",
    "projects",
    "search",
    "copilot",
    "ai-setup",
    "fleet",
    "evidence",
    "tutorials",
    "sites",
    "doc-management",
    "ux-insights",
]
VIEWPORTS = {
    "desktop": {"width": 1440, "height": 900},
    "compact": {"width": 1024, "height": 768},
    "mobile": {"width": 390, "height": 844},
}
SCREENSHOTS = {
    ("desktop", "home"),
    ("desktop", "work-plan"),
    ("desktop", "projects"),
    ("desktop", "ai-setup"),
    ("compact", "work-timeline"),
    ("mobile", "home"),
    ("mobile", "work-plan"),
    ("mobile", "work-timeline"),
    ("mobile", "ai-setup"),
}


def load_route(page: Page, route: str) -> None:
    page.set_content(INDEX_HTML, wait_until="load")
    page.add_style_tag(content=STYLES)
    page.evaluate("route => { window.location.hash = route; }", route)
    page.add_script_tag(content=SCRIPT)


def collect_route(page: Page, route: str, viewport_name: str) -> dict[str, Any]:
    console_errors: list[str] = []
    page_errors: list[str] = []

    def on_console(msg: Any) -> None:
        if msg.type == "error":
            console_errors.append(msg.text)

    def on_page_error(error: Any) -> None:
        page_errors.append(str(error))

    page.on("console", on_console)
    page.on("pageerror", on_page_error)

    load_route(page, route)
    page.wait_for_selector("main h1")
    page.wait_for_timeout(80)

    data = page.evaluate(
        """
        () => {
          const visible = (el) => Boolean(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
          const h1s = [...document.querySelectorAll('h1')].filter(visible).map((el) => el.textContent.trim());
          const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
          const duplicates = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
          const main = document.querySelector('main');
          const ribbon = document.querySelector('#ribbon');
          const panel = document.querySelector('#ribbonPanel');
          const drawer = document.querySelector('#auxDrawer');
          const mobileTrigger = document.querySelector('#mobileSectionTrigger');
          return {
            title: document.title,
            h1s,
            duplicateIds: duplicates,
            bodyScrollWidth: document.body.scrollWidth,
            documentScrollWidth: document.documentElement.scrollWidth,
            viewportWidth: window.innerWidth,
            mainWidth: main ? Math.round(main.getBoundingClientRect().width) : 0,
            mainTop: main ? Math.round(main.getBoundingClientRect().top) : 0,
            ribbonHeight: ribbon ? Math.round(ribbon.getBoundingClientRect().height) : 0,
            ribbonPanelVisible: visible(panel),
            drawerClosed: drawer ? drawer.getAttribute('aria-hidden') === 'true' : false,
            mobileTriggerVisible: visible(mobileTrigger),
            visiblePrimaryButtons: [...document.querySelectorAll('button.primary')].filter(visible).length,
            unlabeledButtons: [...document.querySelectorAll('button')].filter((button) => {
              if (!visible(button)) return false;
              const name = (button.getAttribute('aria-label') || button.textContent || '').trim();
              return !name;
            }).length,
            tables: document.querySelectorAll('table').length,
            dialogs: document.querySelectorAll('dialog').length,
          };
        }
        """
    )
    data["route"] = route
    data["viewport"] = viewport_name
    data["consoleErrors"] = console_errors
    data["pageErrors"] = page_errors
    data["passes"] = {
        "oneVisibleH1": len(data["h1s"]) == 1,
        "noDuplicateIds": not data["duplicateIds"],
        "noPageErrors": not page_errors,
        "noConsoleErrors": not console_errors,
        "noDocumentHorizontalOverflow": data["documentScrollWidth"] <= data["viewportWidth"] + 1,
        "drawerClosedByDefault": data["drawerClosed"],
        "allVisibleButtonsNamed": data["unlabeledButtons"] == 0,
    }

    if (viewport_name == "mobile"):
        data["passes"]["mobileSectionTriggerShown"] = data["mobileTriggerVisible"]
    else:
        data["passes"]["mainCanvasUsefulWidth"] = data["mainWidth"] >= min(880, data["viewportWidth"] - 48)

    if (viewport_name, route) in SCREENSHOTS:
        page.screenshot(path=str(OUTPUT / f"{route}-{viewport_name}.png"), full_page=False)
    page.remove_listener("console", on_console)
    page.remove_listener("pageerror", on_page_error)
    return data


def interaction_smoke(browser: Browser) -> dict[str, Any]:
    context = browser.new_context(viewport=VIEWPORTS["desktop"])
    page = context.new_page()
    page.set_default_timeout(5000)
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    load_route(page, "work-plan")
    page.wait_for_selector("main h1")

    page.click("#ribbonCollapse")
    ribbon_collapsed = page.locator("#ribbon").evaluate("el => el.classList.contains('is-collapsed')")
    page.click("#ribbonCollapse")
    ribbon_expanded = not page.locator("#ribbon").evaluate("el => el.classList.contains('is-collapsed')")

    page.click('[data-action="open-palette"]')
    palette_opened = page.locator("#commandPalette").evaluate("el => el.open")
    page.keyboard.press("Escape")
    palette_closed = not page.locator("#commandPalette").evaluate("el => el.open")

    page.click('[data-action="toggle-copilot"]')
    drawer_opened = page.locator("#auxDrawer").get_attribute("aria-hidden") == "false"
    page.keyboard.press("Escape")
    drawer_closed = page.locator("#auxDrawer").get_attribute("aria-hidden") == "true"

    page.click("#ribbonMore")
    overflow_opened = not page.locator("#overflowMenu").is_hidden()
    page.keyboard.press("Escape")
    overflow_closed = page.locator("#overflowMenu").is_hidden()

    context.close()

    mobile_context = browser.new_context(viewport=VIEWPORTS["mobile"])
    mobile_page = mobile_context.new_page()
    mobile_page.set_default_timeout(5000)
    load_route(mobile_page, "home")
    mobile_page.wait_for_selector("main h1")
    mobile_page.click("#mobileSectionTrigger")
    section_menu_opened = not mobile_page.locator("#sectionMenu").is_hidden()
    mobile_page.click('#sectionMenu [data-route="work-plan"]')
    mobile_page.wait_for_function("() => document.querySelector('main h1')?.textContent.trim() === 'Plan summary'")
    route_changed = mobile_page.locator("main h1").inner_text().strip() == "Plan summary"
    mobile_context.close()

    checks = {
        "ribbonCollapsed": ribbon_collapsed,
        "ribbonExpanded": ribbon_expanded,
        "paletteOpened": palette_opened,
        "paletteClosed": palette_closed,
        "copilotDrawerOpened": drawer_opened,
        "copilotDrawerClosed": drawer_closed,
        "overflowMenuOpened": overflow_opened,
        "overflowMenuClosed": overflow_closed,
        "mobileSectionMenuOpened": section_menu_opened,
        "mobileRouteChanged": route_changed,
        "noPageErrors": not errors,
    }
    return {"checks": checks, "errors": errors, "passed": all(checks.values())}


def main() -> int:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for existing in OUTPUT.glob("*.png"):
        existing.unlink()

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/usr/bin/chromium", headless=True, args=["--no-sandbox", "--disable-dev-shm-usage"])
        results: list[dict[str, Any]] = []
        for viewport_name, viewport in VIEWPORTS.items():
            context = browser.new_context(viewport=viewport, device_scale_factor=1)
            page = context.new_page()
            page.set_default_timeout(5000)
            for route in ROUTES:
                print(f"checking {viewport_name}/{route}", flush=True)
                results.append(collect_route(page, route, viewport_name))
            page.close()
            context.close()
        print("checking interactions", flush=True)
        interactions = interaction_smoke(browser)
        browser.close()

    failed_route_checks = [
        {
            "route": item["route"],
            "viewport": item["viewport"],
            "failed": [name for name, passed in item["passes"].items() if not passed],
        }
        for item in results
        if not all(item["passes"].values())
    ]
    report = {
        "prototype": "Forge Lenses Studio deep UX refactor reference",
        "routeCount": len(ROUTES),
        "viewportCount": len(VIEWPORTS),
        "routeViewportChecks": len(results),
        "allRouteChecksPassed": not failed_route_checks,
        "failedRouteChecks": failed_route_checks,
        "interactionSmoke": interactions,
        "results": results,
    }
    REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    print(json.dumps({
        "routeViewportChecks": len(results),
        "failedRouteChecks": len(failed_route_checks),
        "interactionSmokePassed": interactions["passed"],
        "screenshots": len(list(OUTPUT.glob('*.png'))),
        "report": str(REPORT),
    }, indent=2))
    return 0 if not failed_route_checks and interactions["passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
