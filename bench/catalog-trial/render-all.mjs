// Renders every valid final answer from results/trials.jsonl with the
// trial-only renderer, screenshots it at 360 and 1,200 px wide, measures
// horizontal overflow, and builds the contact sheets.
//
//   node render-all.mjs [--round main]
//
// Writes results/shots/*.png, results/sheets/*.png and results/render.jsonl.

import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { pageHtml, measureOverflow } from "./render-trial.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const round = args.includes("--round") ? args[args.indexOf("--round") + 1] : "main";
const WIDTHS = [360, 1200];
const BROWSER = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

const shots = join(here, "results", "shots");
const sheets = join(here, "results", "sheets");
mkdirSync(shots, { recursive: true });
mkdirSync(sheets, { recursive: true });

const trials = readFileSync(join(here, "results", "trials.jsonl"), "utf8")
  .split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((t) => t.round === round);

const browser = await chromium.launch({ executablePath: BROWSER });
const renderLines = [];
const shotName = (t, w) => `${t.model}-${t.arm}-${t.task}-${t.try}-${w}.png`;

for (const t of trials) {
  if (!t.final_payload) continue;
  for (const width of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const problems = [];
    page.on("pageerror", (e) => problems.push(e.message));
    await page.setContent(pageHtml(t.final_payload, t.arm), { waitUntil: "load" });
    const overflow = await page.evaluate(`(${measureOverflow.toString()})()`);
    const height = await page.evaluate("document.documentElement.scrollHeight");
    await page.screenshot({ path: join(shots, shotName(t, width)), fullPage: true });
    await page.close();
    renderLines.push({ round, model: t.model, arm: t.arm, task: t.task, try: t.try, width, overflow: overflow.any, overflow_page: overflow.page, overflow_worst_px: overflow.worst, offenders: overflow.offenders, height, render_errors: problems });
  }
}
writeFileSync(join(here, "results", "render.jsonl"), renderLines.map((l) => JSON.stringify(l)).join("\n") + "\n");

// ------------------------------------------------------------ contact sheets
// One sheet per task and model: the arms side by side, using the first try of
// each arm that gave a valid answer (try 1 if there is none), at 1,200 and 360.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const models = [...new Set(trials.map((t) => t.model))];
const tasks = [...new Set(trials.map((t) => t.task))];
for (const model of models) {
  for (const task of tasks) {
    for (const width of WIDTHS) {
      const cols = ["A", "B", "C"].map((arm) => {
        const all = trials.filter((t) => t.model === model && t.arm === arm && t.task === task).sort((a, b) => a.try - b.try);
        const pick = all.find((t) => t.final_payload) ?? all[0];
        if (!pick) return `<div class="col"><h3>Arm ${arm}: no trial</h3></div>`;
        const tok = pick.attempts.map((a) => a.output_tokens).join(" + ");
        const head = `Arm ${arm}, try ${pick.try} of ${all.length}${pick.valid_first ? "" : pick.fell_back ? ", fell back" : ", valid after repair"} (${tok} output tokens)`;
        if (!pick.final_payload) {
          const last = pick.attempts.at(-1);
          return `<div class="col"><h3>${esc(head)}</h3><div class="fb"><b>Fell back to text.</b> Errors on the second try:<br>${esc(last.errors.slice(0, 6).join(" | "))}</div></div>`;
        }
        const file = join(shots, shotName(pick, width));
        return `<div class="col" style="width:${width}px"><h3>${esc(head)}</h3><img src="file://${file}"></div>`;
      });
      const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#2b2f3a;font:14px system-ui}.row{display:flex;gap:16px;align-items:flex-start}.col{flex:none}h3{color:#fff;margin:0 0 6px;font-weight:600}h1{color:#fff;font-size:16px;margin:0 0 10px}img{display:block;border:1px solid #555}.fb{background:#fff;padding:12px;width:${width}px;color:#333}</style><h1>${esc(model)} / ${esc(task)} / ${width}px wide</h1><div class="row">${cols.join("")}</div>`;
      const page = await browser.newPage({ viewport: { width: 3 * width + 60, height: 600 } });
      // A file URL, not setContent: a page with no address may not load local images.
      const tmp = join(sheets, ".sheet.html");
      writeFileSync(tmp, html);
      await page.goto(`file://${tmp}`, { waitUntil: "load" });
      await page.screenshot({ path: join(sheets, `${model}-${task}-${width}.png`), fullPage: true });
      await page.close();
    }
  }
}
await browser.close();
rmSync(join(sheets, ".sheet.html"), { force: true });
console.log(`rendered ${renderLines.length} screenshots and ${models.length * tasks.length * WIDTHS.length} sheets`);
