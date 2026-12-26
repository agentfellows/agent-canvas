// The <agent-canvas> element: messages in, blocks out.

import { all, canvasWith, textOf } from "./dom.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { flatten } from "../kit/flatten.js";
import { BLOCK_NAMES, example } from "./fixtures.js";

test("every block of the catalog draws, from its own example", async () => {
  for (const name of BLOCK_NAMES) {
    const canvas = await canvasWith(flatten({ blocks: [example(name)] }));
    assert.equal(all(canvas, ".unsupported").length, 0, name);
    assert.ok(all(canvas, `[data-block="${name}"]`).length >= 1, `${name} has a slot`);
    assert.notEqual(textOf(canvas).trim(), "", name);
  }
});

test("receive ignores what it does not know, and says whether a message changed anything", async () => {
  const canvas = await canvasWith([]);
  assert.equal(canvas.receive({ updateDataModel: { surfaceId: "s", value: {} } }), false);
  assert.equal(canvas.receive({ callFunction: {} }), false);
  assert.equal(canvas.receive("text"), false);
  assert.equal(canvas.receive(null), false);
  assert.equal(canvas.receive({ updateComponents: { surfaceId: "s", components: "no" } }), false);
  assert.equal(canvas.receive({ createSurface: { surfaceId: "s" } }), true);
});

test("a child not yet sent shows a quiet placeholder, replaced when it arrives", async () => {
  const canvas = await canvasWith([
    { createSurface: { surfaceId: "s" } },
    { updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Section", title: "T", children: ["a", "b"] }, { id: "a", component: "Text", text: "first" }] } },
  ]);
  assert.equal(all(canvas, ".placeholder").length, 1);
  assert.equal(all(canvas, ".placeholder")[0].getAttribute("aria-hidden"), "true");
  const first = all(canvas, '[data-id="a"]')[0];
  canvas.receive({ updateComponents: { surfaceId: "s", components: [{ id: "b", component: "Callout", tone: "info", text: "second" }] } });
  assert.equal(all(canvas, ".placeholder").length, 0);
  assert.match(textOf(canvas), /second/);
  assert.equal(all(canvas, '[data-id="a"]')[0], first, "the first block was not redrawn");
});

test("before the root arrives the canvas says it is waiting", async () => {
  const canvas = await canvasWith([{ createSurface: { surfaceId: "s" } }, { updateComponents: { surfaceId: "s", components: [{ id: "a", component: "Text", text: "x" }] } }]);
  assert.match(textOf(canvas), /Waiting/);
});

test("updating a block changes it in place", async () => {
  const canvas = await canvasWith(flatten({ blocks: [{ component: "Text", text: "one" }] }, { surfaceId: "s" }));
  canvas.receive({ updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Text", text: "two" }] } });
  assert.match(textOf(canvas), /two/);
  assert.doesNotMatch(textOf(canvas), /one/);
});

test("deleteSurface removes the surface; two surfaces live side by side", async () => {
  const canvas = await canvasWith([...flatten({ blocks: [{ component: "Text", text: "A" }] }, { surfaceId: "a" }), ...flatten({ blocks: [{ component: "Text", text: "B" }] }, { surfaceId: "b" })]);
  assert.equal(all(canvas, ".surface").length, 2);
  assert.equal(canvas.receive({ deleteSurface: { surfaceId: "a" } }), true);
  assert.equal(all(canvas, ".surface").length, 1);
  assert.doesNotMatch(textOf(canvas), /A\b/);
  assert.equal(canvas.receive({ deleteSurface: { surfaceId: "a" } }), false);
});

test("a section that contains itself does not loop", async () => {
  const canvas = await canvasWith([{ updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Section", title: "T", children: ["root", "x"] }, { id: "x", component: "Section", title: "U", children: ["root"] }] } }]);
  assert.match(textOf(canvas), /already shown/);
});

test("an unknown block is shown as a quiet note, not dropped", async () => {
  const canvas = await canvasWith([{ updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Hologram" }] } }]);
  assert.match(textOf(canvas), /Hologram block cannot be shown/);
});

test("a block with data it cannot draw falls back to its text, not a hole", async () => {
  // A Table whose rows are not rows: lenient drawing handles it; a thrown error would show the text form.
  const canvas = await canvasWith([{ updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Table", columns: [{ key: "a", label: "A" }], rows: [null, 5, "x", { a: 1 }] }] } }]);
  assert.ok(textOf(canvas).includes("A"));
});

test("new blocks are announced through a polite live region", async () => {
  const canvas = await canvasWith(flatten({ blocks: [{ component: "Callout", tone: "warning", title: "Heads up", text: "x" }, example("Decision")] }));
  const live = all(canvas, '[role="status"]')[0];
  assert.equal(live.getAttribute("aria-live"), "polite");
  assert.match(live.textContent, /Callout: Heads up/);
  assert.match(live.textContent, /Decision: Which queue/);
});

test("the theme attribute chooses light, dark or follow-page, and defaults to dark", async () => {
  const canvas = await canvasWith([]);
  assert.equal(canvas.theme, "dark");
  canvas.theme = "light";
  assert.equal(canvas.getAttribute("theme"), "light");
  assert.equal(canvas.theme, "light");
  canvas.theme = "follow-page";
  assert.equal(canvas.theme, "follow-page");
  canvas.setAttribute("theme", "neon");
  assert.equal(canvas.theme, "dark");
});

test("toText on the element gives the answer as it stands", async () => {
  const canvas = await canvasWith(flatten({ blocks: [{ component: "Text", text: "Hello **there**" }] }));
  assert.equal(canvas.toText(), "Hello **there**");
});

test("blocks have part names for hosts to style", async () => {
  const canvas = await canvasWith(flatten({ blocks: [example("Callout"), example("Table"), example("Decision")] }));
  for (const part of ["callout", "table", "decision", "option", "button", "badge"]) {
    assert.ok(all(canvas, "*").some((el) => (el.getAttribute("part") ?? "").split(/\s+/).includes(part)), `a part named ${part}`);
  }
});

test("tables carry a label on every cell for the narrow layout, and real table elements", async () => {
  const canvas = await canvasWith(flatten({ blocks: [example("Table")] }));
  assert.equal(all(canvas, "table").length, 1);
  assert.equal(all(canvas, "thead th").length, 2);
  const cells = all(canvas, "tbody td");
  assert.equal(cells.length, 4);
  assert.deepEqual(cells.slice(0, 2).map((c) => c.getAttribute("data-label")), ["Plan", "Price per month"]);
});

test("steps and milestones are ordered lists; timelines too", async () => {
  const canvas = await canvasWith(flatten({ blocks: [example("Steps"), example("Milestones"), example("Timeline")] }));
  assert.equal(all(canvas, "ol").length, 3);
});

test("a chart has a hidden data table with every value", async () => {
  const canvas = await canvasWith(flatten({ blocks: [example("Chart")] }));
  const table = all(canvas, "table.sr-only")[0];
  assert.ok(table);
  assert.match(table.textContent, /Basic/);
  assert.match(table.textContent, /29/);
  assert.equal(all(canvas, "svg[role='img']").length, 1);
});

test("a chart with nothing to draw says so", async () => {
  const canvas = await canvasWith(flatten({ blocks: [{ component: "Chart", kind: "bar", series: [{ name: "x", points: [] }] }] }));
  assert.match(textOf(canvas), /nothing to chart/);
});

test("no block ever puts an agent string into the page as markup", async () => {
  const hostile = '<img src=x onerror="window.__pwned=1">';
  const everything = flatten({
    blocks: [
      { component: "Text", text: hostile },
      { component: "Callout", tone: "info", title: hostile, text: hostile },
      { component: "Tags", items: [{ label: hostile }] },
      { component: "Highlight", text: hostile, note: hostile },
      { component: "KeyFacts", items: [{ label: hostile, value: hostile, hint: hostile }] },
      { component: "Table", caption: hostile, columns: [{ key: "a", label: hostile }], rows: [{ a: hostile }] },
      { component: "Chart", kind: "bar", caption: hostile, series: [{ name: hostile, points: [{ label: hostile, value: 1 }] }] },
      { component: "Steps", items: [{ title: hostile, detail: hostile, owner: hostile }] },
      { component: "Timeline", events: [{ when: hostile, title: hostile, detail: hostile }] },
      { component: "Milestones", items: [{ title: hostile, due: hostile, deliverables: [hostile] }] },
      { component: "Progress", label: hostile, value: 1 },
      { component: "Decision", question: hostile, options: [{ id: "a", title: hostile, summary: hostile, pros: [hostile], cons: [hostile] }, { id: "b", title: "B" }], recommended: "a", why: hostile },
      { component: "Confirm", question: hostile, consequence: hostile, recommended: "stop" },
      { component: "Section", title: hostile, children: [] },
    ],
  });
  const canvas = await canvasWith(everything);
  assert.equal(all(canvas, "img, script, iframe, object, embed").length, 0);
  for (const el of all(canvas, "*")) {
    for (const name of el.getAttributeNames()) assert.ok(!name.startsWith("on"), `${el.localName} has ${name}`);
  }
  assert.ok(textOf(canvas).includes(hostile));
});

test("reset() clears surfaces and remembered choices, and the canvas can be used again", async () => {
  const decision = (question) => flatten({ blocks: [{ component: "Decision", question, options: [{ id: "pg", title: "Postgres" }, { id: "lite", title: "SQLite" }], recommended: "pg", why: "Known." }] });
  const canvas = await canvasWith(decision("First?"));
  assert.equal(canvas.settle("root", "lite"), true);
  assert.deepEqual(canvas.settledFor("answer", "root"), { choice: "lite" });
  canvas.reset();
  assert.equal(all(canvas, ".surface").length, 0);
  assert.equal(canvas.toText(), "");
  assert.equal(canvas.settledFor("answer", "root"), undefined);
  for (const message of decision("Second?")) canvas.receive(message);
  assert.match(canvas.toText(), /Second\?/);
  assert.ok(all(canvas, "button").length > 0, "the new decision is open again");
});
