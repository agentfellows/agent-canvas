// Checks the catalog files against each other and against their own
// examples. Run with: node test.mjs (from bench/catalog-trial).

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { ARMS } from "./lib/arms.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

let failures = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`ok   ${name}`);
  } catch (e) {
    failures += 1;
    console.log(`FAIL ${name}\n     ${e.message}`);
  }
}

check("results.json and show.json are generated from the same blocks and are current", () => {
  execFileSync("node", [join(root, "catalog", "build.mjs"), "--check"], { stdio: "pipe" });
});

const results = JSON.parse(readFileSync(join(root, "catalog", "results.json"), "utf8"));
const show = JSON.parse(readFileSync(join(root, "catalog", "show.json"), "utf8"));

check("both forms hold the same fourteen blocks with the same properties", () => {
  const flat = Object.keys(results.components);
  const nested = Object.keys(show.$defs).filter((k) => k !== "block");
  assert.deepEqual(flat, nested);
  assert.equal(flat.length, 14);
  for (const name of flat) {
    const f = Object.keys(results.components[name].properties).sort();
    const n = Object.keys(show.$defs[name].properties).sort();
    assert.deepEqual(f, n, name);
  }
});

// Every example in instructions.md must be a valid block in both forms.
const instructions = readFileSync(join(root, "catalog", "instructions.md"), "utf8");
const examples = [...instructions.matchAll(/```json\n(.*?)\n```/gs)].map((m) => JSON.parse(m[1]));

check("instructions.md has one example per block", () => {
  assert.equal(examples.length, 14);
  assert.deepEqual(examples.map((e) => e.component), Object.keys(results.components));
});

for (const example of examples) {
  check(`example ${example.component} is valid, nested and flat`, () => {
    // Nested: the Section example is empty, so put a Text inside to be realistic.
    const nested = structuredClone(example);
    if (nested.component === "Section") nested.children = [{ component: "Text", text: "Hello." }];
    assert.deepEqual(ARMS.B.validate({ blocks: [nested] }), []);
    // Flat: give each block an id, hang it under a root Section.
    const leaf = { ...structuredClone(example), id: "leaf" };
    const components =
      example.component === "Section"
        ? [{ ...leaf, id: "root", children: [] }]
        : [{ id: "root", component: "Section", title: "t", children: ["leaf"] }, leaf];
    assert.deepEqual(ARMS.C.validate({ components }), []);
    assert.equal(ARMS.C.fullSchemaOk({ components }), true);
  });
}

check("the checks refuse what they should", () => {
  const bad = (arm, input) => assert.notDeepEqual(ARMS[arm].validate(input), [], JSON.stringify(input).slice(0, 80));
  bad("B", { blocks: [{ component: "Callout", tone: "loud", text: "x" }] });
  bad("B", { blocks: [{ component: "Text", text: "x", color: "red" }] });
  bad("B", { blocks: [{ component: "Nope" }] });
  bad("B", { blocks: [{ component: "Decision", question: "q", options: [{ id: "a", title: "A" }, { id: "b", title: "B" }], recommended: "z", why: "w" }] });
  bad("B", { blocks: [{ component: "Text", text: "x".repeat(10001) }] });
  bad("B", { blocks: Array.from({ length: 201 }, () => ({ component: "Text", text: "x" })) });
  bad("C", { components: [{ id: "a", component: "Text", text: "x" }] }); // no root
  bad("C", { components: [{ id: "root", component: "Section", title: "t", children: ["ghost"] }] });
  bad("C", { components: [{ id: "root", component: "Section", title: "t", children: ["root"] }] }); // cycle
  bad("C", { components: [{ id: "root", component: "Text", text: "x" }, { id: "root", component: "Text", text: "y" }] });
  bad("C", { components: [{ id: "root", component: "Table", columns: [{ key: "a", label: "A" }], rows: Array.from({ length: 501 }, () => ({ a: 1 })) }] });
  bad("A", { components: [{ id: "root", component: "Column", children: ["x"] }] });
  bad("A", { components: [{ id: "root", component: "Text" }] });
});

check("A2UI's basic catalog accepts a plain valid answer", () => {
  const input = {
    components: [
      { id: "root", component: "Column", children: ["t", "b"] },
      { id: "t", component: "Text", text: { "@path": "/title" } },
      { id: "b", component: "Button", child: "bt", action: { event: { name: "go" } } },
      { id: "bt", component: "Text", text: "Go" },
    ],
    dataModel: { title: "Hello" },
  };
  assert.deepEqual(ARMS.A.validate(input), []);
  assert.equal(ARMS.A.fullSchemaOk(input), true);
});

check("limits are in the schema", () => {
  const s = JSON.stringify(results);
  for (const limit of ["\"maxItems\":500", "\"maxItems\":1000", "\"maxLength\":10000", "\"maxItems\":200"]) {
    assert.ok(JSON.stringify(results).includes(limit) || JSON.stringify(results, null, 0).includes(limit), limit);
  }
  assert.ok(s.length > 0);
});

console.log(failures === 0 ? "all passed" : `${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
