// Builds the table and the contact sheets from the records in results/.
//
//   node bench/kit-live/report.mjs
//
// Writes results/table.md and results/sheet-<runner>.jpg for each runner
// that has records. Round folders (results/round-N/) are not included: they
// are runs set aside, kept as they were.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { contactSheet } from "./lib/sheet.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const results = join(here, "results");
const TASKS = ["offsite", "database", "incident", "laptops", "release"];
const RUNNERS = [
  { tag: "claude", label: "Claude Code, sonnet" },
  { tag: "local", label: "qwen3.5:9b, short schema" },
  { tag: "local-full", label: "qwen3.5:9b, full schema" },
];

const yes = (v) => (v ? "yes" : "no");
const rows = [];
for (const { tag, label } of RUNNERS) {
  for (const task of TASKS) {
    const file = join(results, `${tag}-${task}.json`);
    if (!existsSync(file)) continue;
    const r = JSON.parse(readFileSync(file, "utf8"));
    const cost = r.cost_usd === 0 ? "none (local)" : `$${r.cost_usd.toFixed(3)}`;
    rows.push(`| ${task} | ${label} | ${yes(r.valid_first_try)} | ${yes(r.repaired)} | ${yes(r.fell_back)} | ${r.choice_round_trip} | ${cost} | ${r.seconds.toFixed(0)} |`);
  }
}
const table = ["| Task | Model | Valid first try | Repaired | Fell back | Choice round trip | Cost | Seconds |", "|---|---|---|---|---|---|---|---|", ...rows].join("\n");
writeFileSync(join(results, "table.md"), `${table}\n`);
console.log(table);

for (const { tag, label } of RUNNERS) {
  const shots = TASKS.map((t) => ({ label: `${tag} ${t}`, file: join(results, "shots", `${tag}-${t}.png`) })).filter((s) => existsSync(s.file));
  if (shots.length === 0) continue;
  await contactSheet({ title: `agent-canvas live check: ${label}, canvas window at 1,200 px`, shots, out: join(results, `sheet-${tag}.jpg`), tmp: join(results, ".sheet.html") });
  console.log(`wrote results/sheet-${tag}.jpg`);
}
