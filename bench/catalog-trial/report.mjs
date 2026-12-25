// Summarises results/trials.jsonl and results/render.jsonl into
// results/summary.md (tables) and prints it.
//   node report.mjs [--round main]

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const round = args.includes("--round") ? args[args.indexOf("--round") + 1] : "main";
const lines = (f) => readFileSync(join(here, "results", f), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const trials = lines("trials.jsonl").filter((t) => t.round === round);
const renders = lines("render.jsonl").filter((r) => r.round === round);

const median = (xs) => {
  const s = xs.filter((x) => x != null).sort((a, b) => a - b);
  if (!s.length) return "-";
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r1 = (x) => (typeof x === "number" ? Math.round(x * 10) / 10 : x);
const sum = (xs) => xs.reduce((a, b) => a + (b ?? 0), 0);

let out = "";
const ARMS = ["A", "B", "C"];
for (const model of ["deepseek", "local"]) {
  const mt = trials.filter((t) => t.model === model);
  if (!mt.length) continue;
  out += `\n### ${model} (${mt[0].model_id})\n\n| Arm | Trials | Valid first try | Valid after repair | Fell back to text | Median output tokens (first call) | Median answer tokens (first call, without reasoning) | Median seconds (first call) | Overflow at 360 | Overflow at 1,200 |\n|---|---|---|---|---|---|---|---|---|---|\n`;
  for (const arm of ARMS) {
    const t = mt.filter((x) => x.arm === arm);
    const n = t.length;
    const ov = (w) => {
      const r = renders.filter((x) => x.model === model && x.arm === arm && x.width === w);
      return `${r.filter((x) => x.overflow).length} of ${r.length}`;
    };
    out += `| ${arm} | ${n} | ${t.filter((x) => x.valid_first).length} | ${t.filter((x) => x.valid_after_repair).length} | ${t.filter((x) => x.fell_back).length} | ${median(t.map((x) => x.attempts[0].output_tokens))} | ${median(t.map((x) => x.attempts[0].output_tokens - (x.attempts[0].reasoning_tokens ?? 0)))} | ${r1(median(t.map((x) => x.attempts[0].seconds)))} | ${ov(360)} | ${ov(1200)} |\n`;
  }
}

// Failures: which kinds of error, per arm.
out += "\n### What the first-try failures were\n\n| Model | Arm | Failed first try | Only unknown-property errors | Other (examples) |\n|---|---|---|---|---|\n";
for (const model of ["deepseek", "local"]) {
  for (const arm of ARMS) {
    const f = trials.filter((t) => t.model === model && t.arm === arm && !t.valid_first);
    if (!trials.some((t) => t.model === model && t.arm === arm)) continue;
    const onlyUnknown = f.filter((t) => t.errors.every((e) => /additional properties|unevaluated properties/.test(e))).length;
    const others = [...new Set(f.flatMap((t) => t.errors).filter((e) => !/additional properties|unevaluated properties/.test(e)).map((e) => e.replace(/components\[\d+\] \([^)]*\) /, "").replace(/\d+/g, "N").slice(0, 70)))].slice(0, 3);
    out += `| ${model} | ${arm} | ${f.length} | ${onlyUnknown} | ${others.join("; ").replaceAll("|", "/")} |\n`;
  }
}

const used = trials.filter((t) => t.model === "deepseek").flatMap((t) => t.attempts);
const all = lines("trials.jsonl").filter((t) => t.model === "deepseek").flatMap((t) => t.attempts);
out += `\nDeepSeek tokens, round ${round}: ${sum(used.map((a) => a.input_tokens))} in, ${sum(used.map((a) => a.output_tokens))} out (of which ${sum(used.map((a) => a.reasoning_tokens))} reasoning). All rounds including smoke tests: ${sum(all.map((a) => a.input_tokens))} in, ${sum(all.map((a) => a.output_tokens))} out.\n`;
const disagree = trials.filter((t) => t.final_payload && t.full_schema_ok === false).length;
out += `Final answers that the arm's full bundled schema refused although the trial's checks passed: ${disagree}.\n`;

writeFileSync(join(here, "results", "summary.md"), out);
console.log(out);
