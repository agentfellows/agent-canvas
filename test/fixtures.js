// What several tests share: the catalog's examples, its schemas, and a
// validator for flat A2UI components built from them with ajv (a dev
// dependency only).

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const readText = (path) => readFileSync(join(root, path), "utf8");
export const readJson = (path) => JSON.parse(readText(path));

export const results = readJson("catalog/results.json");
export const show = readJson("catalog/show.json");

/** The nested example block of each of the 14 blocks, from instructions.md. */
export const EXAMPLES = [...readText("catalog/instructions.md").matchAll(/```json\n(.*?)\n```/gs)].map((m) => JSON.parse(m[1]));

/** The example of a block, made ready to show: a Section gets something inside. */
export function example(name) {
  const found = structuredClone(EXAMPLES.find((e) => e.component === name));
  if (name === "Section") found.children = [{ component: "Text", text: "Inside the section." }];
  return found;
}

export const BLOCK_NAMES = Object.keys(results.components);

// ------------------------------------------------------- flat validation

const ajv = new Ajv2020({ strict: false, allErrors: true });
// The catalog points at A2UI's common types by a relative file name. Point it
// at the copy the trial kept, under that file's own address.
const COMMON_ID = "https://a2ui.org/specification/v1_0/common_types.json";
const common = readJson("bench/catalog-trial/a2ui/common_types.json");
ajv.addSchema(common, COMMON_ID);
const catalog = JSON.parse(JSON.stringify(results).replaceAll('"common_types.json#/', `"${COMMON_ID}#/`));
ajv.addSchema(catalog, results.$id);

const validateComponent = ajv.compile({ $ref: `${results.$id}#/$defs/anyComponent` });
const idPattern = new RegExp(common.$defs.ComponentId.pattern, "u");

/**
 * Checks a flat list of components as A2UI and the catalog ask: each one
 * valid for its block, identifiers valid and unique, a `root`, every child
 * present, no loops. Returns the problems, none when it is fine.
 * @param {any[]} components
 * @returns {string[]}
 */
export function checkFlat(components) {
  const problems = [];
  const ids = new Set();
  for (const c of components) {
    if (!idPattern.test(c.id)) problems.push(`id ${JSON.stringify(c.id)} breaks A2UI's identifier rule`);
    if (ids.has(c.id)) problems.push(`id ${c.id} is used twice`);
    ids.add(c.id);
    if (!validateComponent(c)) problems.push(`${c.id}: ${ajv.errorsText(validateComponent.errors)}`);
  }
  if (!ids.has("root")) problems.push("no component has the id root");
  const byId = new Map(components.map((c) => [c.id, c]));
  const visiting = new Set();
  const walk = (id) => {
    if (visiting.has(id)) return problems.push(`a loop through ${id}`);
    visiting.add(id);
    for (const child of byId.get(id)?.children ?? []) {
      if (!byId.has(child)) problems.push(`${id} has the child ${child}, which does not exist`);
      else walk(child);
    }
    visiting.delete(id);
  };
  if (byId.has("root")) walk("root");
  return problems;
}

/** All valid trial answers of the nested and flat arms, from the trial's raw results. */
export function trialAnswers() {
  return readText("bench/catalog-trial/results/trials.jsonl")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((r) => r.round === "main" && r.final_payload && (r.valid_first || r.valid_after_repair));
}
