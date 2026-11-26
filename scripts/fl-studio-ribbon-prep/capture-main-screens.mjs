#!/usr/bin/env node
/**
 * Capture full-height PNGs for Forge Lenses Studio main (3rd-level) screens.
 * Uses lenses-enterprise Playwright; expands nested scroll roots before fullPage shot.
 *
 * Usage:
 *   node scripts/fl-studio-ribbon-prep/capture-main-screens.mjs [--out <dir>] [--base <url>]
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");

function resolvePlaywright() {
  const require = createRequire(import.meta.url);
  const roots = [
    path.join(REPO_ROOT, "lenses-enterprise"),
    process.env.STUDIO_UI_ROOT,
    process.env.CONSUMER_REPO_ROOT,
  ].filter(Boolean);
  for (const root of roots) {
    const pkg = path.join(root, "node_modules", "playwright");
    if (fs.existsSync(pkg)) return require(path.join(pkg, "index.js"));
  }
  throw new Error("playwright not found — run npm install in lenses-enterprise");
}

const { chromium } = resolvePlaywright();

const SCROLL_SELECTORS = [
  ".le-page--main[data-studio-scroll]",
  ".le-page--main",
  "#le-studio-export-root",
  "main.fc-main",
  "[data-studio-scroll]",
];

function studioPageUrl(baseUrl, pathname) {
  const base = baseUrl.replace(/\/$/, "");
  if (!pathname || pathname === "/") return `${base}/`;
  const tail = pathname.startsWith("/") ? pathname.slice(1) : pathname;
  return `${base}/${tail}`;
}
function parseArgs(argv) {
  const out = {
    outDir: path.join(REPO_ROOT, "workbench/studio-ribbon-prep/snapshots"),
    baseUrl: "http://127.0.0.1:8080/studio",
    manifest: path.join(__dirname, "main-screens.json"),
    hideCopilot: true,
    maxHeight: parseInt(process.env.STUDIO_UX_MAX_CAPTURE_HEIGHT || "12000", 10),
    only: null,
  };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--out" && argv[i + 1]) out.outDir = path.resolve(argv[++i]);
    else if (argv[i] === "--base" && argv[i + 1]) out.baseUrl = argv[++i].replace(/\/$/, "");
    else if (argv[i] === "--manifest" && argv[i + 1]) out.manifest = path.resolve(argv[++i]);
    else if (argv[i] === "--keep-copilot") out.hideCopilot = false;
    else if (argv[i] === "--max-height" && argv[i + 1]) out.maxHeight = parseInt(argv[++i], 10);
    else if (argv[i] === "--only" && argv[i + 1]) out.only = new Set(argv[++i].split(",").map((s) => s.trim()).filter(Boolean));
  }
  return out;
}

async function waitForStudioReady(page) {
  await page.waitForLoadState("domcontentloaded");
  const deadline = Date.now() + 120_000;
  let ready = false;
  while (Date.now() < deadline) {
    ready = await page.evaluate(() =>
      Boolean(
        document.querySelector(".le-page--main, #le-studio-export-root, .le-studio-chrome"),
      ),
    );
    if (ready) break;
    await page.waitForTimeout(500);
  }
  if (!ready) {
    throw new Error("STUDIO_SHELL_NOT_READY");
  }

  await page.addStyleTag({
    content:
      ".le-splash, .le-virtual-camera-splash { display: none !important; pointer-events: none !important; }",
  });
  await page.waitForTimeout(1500);
}

async function applyActions(page, actions = []) {
  for (const action of actions) {
    if (action.type === "wait") {
      await page.waitForTimeout(action.ms ?? 500);
      continue;
    }
    if (action.type === "click" && action.selector) {
      await page.locator(action.selector).first().click();
    }
  }
}

async function expandScrollRoots(page, maxHeight) {
  return page.evaluate(
    ({ selectors, maxH }) => {
      const chain = [];
      const pick = () => {
        for (const sel of selectors) {
          const el = document.querySelector(sel);
          if (el) return el;
        }
        return document.scrollingElement || document.documentElement;
      };
      const root = pick();
      const nodes = new Set([root]);
      for (const sel of [".le-studio-chrome", ".le-main-column", ".le-page-rail-wrap", "#root"]) {
        const el = document.querySelector(sel);
        if (el) nodes.add(el);
      }
      for (const node of [document.documentElement, document.body, document.getElementById("root")]) {
        if (node) nodes.add(node);
      }
      for (const el of nodes) {
        chain.push({
          el,
          overflow: el.style.overflow,
          height: el.style.height,
          maxHeight: el.style.maxHeight,
          minHeight: el.style.minHeight,
          flex: el.style.flex,
        });
        el.style.overflow = "visible";
        el.style.height = "auto";
        el.style.maxHeight = maxH > 0 ? `${maxH}px` : "none";
        el.style.minHeight = "auto";
        if (el.style.flex) el.style.flex = "none";
      }
      const copilot = document.querySelector(".le-copilot-rail");
      if (copilot) {
        chain.push({ el: copilot, display: copilot.style.display });
        if (window.__hideCopilotForCapture) copilot.style.display = "none";
      }
      return {
        scrollHeight: root.scrollHeight,
        clientHeight: root.clientHeight,
        selector: root.matches?.(".le-page--main")
          ? ".le-page--main"
          : root.id
            ? `#${root.id}`
            : root.className?.toString?.() || "document",
      };
    },
    { selectors: SCROLL_SELECTORS, maxH: maxHeight },
  );
}

async function capturePage(page, pageDef, opts) {
  const target = studioPageUrl(opts.baseUrl, pageDef.path);
  await page.goto(target, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await waitForStudioReady(page);
  await applyActions(page, pageDef.actions);
  await page.waitForTimeout(400);

  const slugDir = path.join(opts.outDir, pageDef.slug);
  fs.mkdirSync(slugDir, { recursive: true });

  const viewportPath = path.join(slugDir, "viewport.png");
  await page.screenshot({ path: viewportPath, fullPage: false });

  await page.evaluate((hide) => {
    window.__hideCopilotForCapture = hide;
  }, opts.hideCopilot);

  const metrics = await expandScrollRoots(page, opts.maxHeight);
  await page.waitForTimeout(200);

  const fullPath = path.join(slugDir, "full-height.png");
  await page.screenshot({ path: fullPath, fullPage: true });

  const dims = await page.evaluate(() => ({
    documentHeight: document.documentElement.scrollHeight,
    bodyHeight: document.body.scrollHeight,
    h1: document.querySelector("h1")?.textContent?.trim() ?? "",
    title: document.title,
    url: location.href,
  }));

  const meta = {
    slug: pageDef.slug,
    path: pageDef.path,
    title: pageDef.title,
    purpose: pageDef.purpose ?? "",
    captured_at: new Date().toISOString(),
    scroll_root: metrics.selector,
    scroll_height: metrics.scrollHeight,
    client_height: metrics.clientHeight,
    screenshot_document_height: dims.documentHeight,
    h1: dims.h1,
    document_title: dims.title,
    url: dims.url,
    files: {
      viewport: "viewport.png",
      full_height: "full-height.png",
    },
  };

  if (
    metrics.scrollHeight > 900 &&
    dims.documentHeight > 0 &&
    dims.documentHeight < metrics.scrollHeight * 0.85
  ) {
    meta.warning = "FULLPAGE_SHOT_MAY_BE_TRUNCATED";
  }

  fs.writeFileSync(path.join(slugDir, "capture.json"), `${JSON.stringify(meta, null, 2)}\n`);
  return meta;
}

async function main() {
  const opts = parseArgs(process.argv);
  const manifest = JSON.parse(fs.readFileSync(opts.manifest, "utf8"));
  const pages = (manifest.pages ?? []).filter((p) => !opts.only || opts.only.has(p.slug));
  fs.mkdirSync(opts.outDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const apiOrigin = opts.baseUrl.replace(/\/studio\/?$/, "");

  const results = [];
  let failed = 0;
  for (const pageDef of pages) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(120_000);
    page.setDefaultNavigationTimeout(120_000);
    await page.request.get(`${apiOrigin}/api/workspace-state`).catch(() => undefined);
    try {
      const meta = await capturePage(page, pageDef, opts);
      results.push({ ok: true, ...meta });
      console.log(`OK  ${pageDef.slug}  scroll=${meta.scroll_height}  shot=${meta.screenshot_document_height}`);
    } catch (err) {
      failed += 1;
      results.push({ ok: false, slug: pageDef.slug, error: String(err?.message || err) });
      console.error(`FAIL ${pageDef.slug}: ${err?.message || err}`);
    } finally {
      await context.close();
    }
  }

  const summary = {
    captured_at: new Date().toISOString(),
    base_url: opts.baseUrl,
    page_count: pages.length,
    ok_count: results.filter((r) => r.ok).length,
    failed_count: failed,
    pages: results,
  };
  fs.writeFileSync(path.join(opts.outDir, "capture-summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  await browser.close();
  if (failed) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
