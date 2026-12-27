// The guide site in a real browser. It assembles the site, serves it under
// the path /canvas/ (where it will live on agentfellows.dev, so a link that
// only works at the root of a host is caught), and checks that every page:
//
//   * loads with no console error and no script error, and draws its canvases,
//   * does not scroll sideways at 360 and 1,200 pixels,
//   * links only to files that exist (and to anchors that exist).
//
// Run by `npm run shots`, and alone with `node test/site-check.mjs`. Set
// SITE_SHOTS to a folder to save a picture of each page.

import { createServer } from "node:http";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { assembleSite } from "../scripts/site.mjs";

const BROWSER = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const PREFIX = "/canvas/";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".md": "text/plain; charset=utf-8", ".css": "text/css" };

/** Serves a folder under PREFIX on a free port; anything outside it is a 404. */
function serve(dir) {
  const server = createServer((req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
      if (!path.startsWith(PREFIX)) throw new Error("outside the prefix");
      let rel = normalize(path.slice(PREFIX.length));
      if (rel === "" || rel.endsWith("/")) rel += "index.html";
      if (rel.includes("..")) throw new Error("outside the folder");
      const body = readFileSync(join(dir, rel));
      res.writeHead(200, { "content-type": TYPES[extname(rel)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = /** @type {import("node:net").AddressInfo} */ (server.address());
      resolve({ port, close: () => new Promise((done) => server.close(() => done(undefined))) });
    });
  });
}

/**
 * @param {import("playwright-core").Browser} browser
 * @param {string[]} failures Where a failed check is written down.
 * @returns {Promise<number>} How many checks ran.
 */
export async function siteChecks(browser, failures) {
  const dir = mkdtempSync(join(tmpdir(), "guide-"));
  assembleSite(dir);
  const pages = readdirSync(dir).filter((f) => f.endsWith(".html"));
  const server = await serve(dir);
  const origin = `http://127.0.0.1:${server.port}`;
  const shots = process.env.SITE_SHOTS;
  let ran = 0;
  const fail = (/** @type {string} */ what) => failures.push(`site: ${what}`);

  try {
    const page = await browser.newPage();
    /** @type {string[]} */
    let logged = [];
    page.on("console", (m) => m.type() === "error" && logged.push(`console error: ${m.text()}`));
    page.on("pageerror", (e) => logged.push(`script error: ${e.message}`));
    page.on("requestfailed", (r) => logged.push(`request failed: ${r.url()}`));
    page.on("response", (r) => r.status() >= 400 && logged.push(`${r.status()} for ${r.url()}`));

    /** @type {Map<string, Set<string>>} */
    const anchors = new Map();
    /** @type {Array<[string, string]>} */
    const links = [];

    for (const file of pages) {
      for (const width of [360, 1200]) {
        logged = [];
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${origin}${PREFIX}${file}`);
        await page.waitForSelector("html[data-ready]", { timeout: 10000 }).catch(() => fail(`${file} at ${width}px never finished drawing`));
        // A canvas fades its blocks in inside its shadow root, which the page's own
        // getAnimations() does not list, so ask each canvas. A picture taken halfway
        // looks washed out. (Looping animations, such as a spinner, are not waited for.)
        await page.evaluate(
          "Promise.all([...document.querySelectorAll('agent-canvas')].flatMap((c) => c.shadowRoot.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))))",
        );
        await page.waitForTimeout(150);
        ran += 1;

        const scroll = await page.evaluate("document.documentElement.scrollWidth");
        if (scroll > width) fail(`${file} scrolls sideways at ${width}px (${scroll}px of content)`);
        const canvases = await page.evaluate("document.querySelectorAll('agent-canvas').length");
        const drawn = await page.evaluate("[...document.querySelectorAll('agent-canvas')].filter((c) => c.shadowRoot && c.shadowRoot.children.length > 0).length");
        if (canvases !== drawn) fail(`${file}: ${canvases - drawn} of ${canvases} canvases drew nothing`);
        for (const line of logged) fail(`${file} at ${width}px: ${line}`);
        if (shots) await page.screenshot({ path: join(shots, `${file.replace(/\.html$/, "")}-${width}.png`), fullPage: true });

        if (width === 1200) {
          anchors.set(file, new Set(await page.evaluate("[...document.querySelectorAll('[id]')].map((e) => e.id)")));
          for (const href of await page.evaluate("[...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))")) links.push([file, href]);
        }
      }
    }

    // Every internal link: a file that is served, and an anchor that exists.
    for (const [from, href] of links) {
      if (/^(https?:|mailto:)/.test(href)) {
        if (href.startsWith("http://")) fail(`${from} links to ${href}, which is not https`);
        continue;
      }
      if (href.startsWith("/")) fail(`${from} links to ${href}, which only works at the root of a host`);
      const [target, anchor] = href.split("#");
      const file = target === "" ? from : target;
      const response = await fetch(`${origin}${PREFIX}${file}`);
      ran += 1;
      if (!response.ok) fail(`${from} links to ${href}, which is not served`);
      else if (anchor && file.endsWith(".html") && !anchors.get(file)?.has(anchor)) fail(`${from} links to ${href}, but ${file} has no #${anchor}`);
    }
    await page.close();
  } finally {
    await server.close();
  }
  return ran;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch({ executablePath: BROWSER });
  /** @type {string[]} */
  const failures = [];
  try {
    const ran = await siteChecks(browser, failures);
    console.log(`${ran} site checks run`);
  } finally {
    await browser.close();
  }
  for (const f of failures) console.log(`  ${f}`);
  process.exitCode = failures.length > 0 ? 1 : 0;
}
