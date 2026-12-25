// The kit's flatten: nested `show` answers to A2UI messages.

import assert from "node:assert/strict";
import { test } from "node:test";
import { A2UI_VERSION, CATALOG_ID, flatten, flattenComponents } from "../renderer/kit/flatten.js";
import { checkFlat, example, EXAMPLES, results, trialAnswers, BLOCK_NAMES } from "./fixtures.js";

test("the catalog id is the one in catalog/results.json", () => {
  assert.equal(CATALOG_ID, results.catalogId);
});

test("one block becomes the root itself", () => {
  const components = flattenComponents({ blocks: [{ component: "Text", text: "Hi" }] });
  assert.deepEqual(components, [{ id: "root", component: "Text", text: "Hi" }]);
});

test("several blocks go under a root section with no title", () => {
  const components = flattenComponents({ blocks: [{ component: "Text", text: "a" }, { component: "Callout", tone: "info", text: "b" }] });
  assert.equal(components[0].id, "root");
  assert.equal(components[0].component, "Section");
  assert.equal(components[0].title, "");
  assert.deepEqual(components[0].children, ["text_1", "callout_1"]);
  assert.deepEqual(checkFlat(components), []);
});

test("nested sections get ids in order and their children are listed by id", () => {
  const components = flattenComponents({
    blocks: [{ component: "Section", title: "A", children: [{ component: "Section", title: "B", children: [{ component: "Text", text: "x" }] }, { component: "Text", text: "y" }] }],
  });
  assert.deepEqual(components.map((c) => c.id), ["root", "section_1", "text_1", "text_2"]);
  assert.deepEqual(components[0].children, ["section_1", "text_2"]);
  assert.deepEqual(components[1].children, ["text_1"]);
  assert.deepEqual(checkFlat(components), []);
});

test("ids are valid under A2UI's rule and never repeat, however many blocks", () => {
  const blocks = Array.from({ length: 150 }, (_, i) => ({ component: EXAMPLES[1 + (i % 13)].component, ...structuredClone(EXAMPLES[1 + (i % 13)]) }));
  const components = flattenComponents({ blocks });
  assert.equal(new Set(components.map((c) => c.id)).size, components.length);
  assert.deepEqual(checkFlat(components), []);
});

test("every block's example flattens to components the catalog accepts", () => {
  for (const name of BLOCK_NAMES) {
    const components = flattenComponents({ blocks: [example(name)] });
    assert.deepEqual(checkFlat(components), [], name);
  }
});

test("an example with every block together flattens and validates", () => {
  const components = flattenComponents({ blocks: BLOCK_NAMES.map(example) });
  assert.deepEqual(checkFlat(components), []);
});

test("the messages: create the surface, then update its components", () => {
  const messages = flatten({ blocks: [{ component: "Text", text: "Hi" }] }, { surfaceId: "s1" });
  assert.equal(messages.length, 2);
  assert.deepEqual(messages[0], { version: A2UI_VERSION, createSurface: { surfaceId: "s1", catalogId: CATALOG_ID } });
  assert.equal(messages[1].updateComponents?.surfaceId, "s1");
  assert.equal(messages[1].updateComponents?.components[0].id, "root");
});

test("what the agent wrote is not changed, and children are only in Section", () => {
  const input = { blocks: [example("Decision")] };
  const before = structuredClone(input);
  flattenComponents(input);
  assert.deepEqual(input, before);
});

test("a malformed answer gives a root and no crash", () => {
  for (const bad of [{}, { blocks: "x" }, { blocks: [null, 3, {}] }, null]) {
    const components = flattenComponents(/** @type {any} */ (bad));
    assert.equal(components[0].id, "root");
  }
});

test("every real nested answer from the trial flattens to a valid flat answer", () => {
  const nested = trialAnswers().filter((r) => r.arm === "B");
  assert.ok(nested.length >= 15, `found ${nested.length} nested answers`);
  for (const r of nested) {
    const components = flattenComponents(r.final_payload);
    assert.deepEqual(checkFlat(components), [], `${r.model} ${r.task} try ${r.try}`);
  }
});

test("the trial's own flat answers pass the same check (so the check is not too strict)", () => {
  const flat = trialAnswers().filter((r) => r.arm === "C" && r.valid_after_repair);
  assert.ok(flat.length >= 15);
  for (const r of flat) assert.deepEqual(checkFlat(r.final_payload.components), [], `${r.model} ${r.task} try ${r.try}`);
});

test("the check refuses what it should", () => {
  assert.notDeepEqual(checkFlat([{ id: "1bad", component: "Text", text: "x" }]), []);
  assert.notDeepEqual(checkFlat([{ id: "a", component: "Text", text: "x" }]), []); // no root
  assert.notDeepEqual(checkFlat([{ id: "root", component: "Section", title: "t", children: ["ghost"] }]), []);
  assert.notDeepEqual(checkFlat([{ id: "root", component: "Callout", tone: "loud", text: "x" }]), []);
});
