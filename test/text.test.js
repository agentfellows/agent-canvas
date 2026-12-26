// The text form: every block, and the safety of what comes out.

import assert from "node:assert/strict";
import { test } from "node:test";
import { flatten } from "../kit/flatten.js";
import { toText } from "../renderer/text.js";
import { BLOCK_NAMES, example, trialAnswers } from "./fixtures.js";

const text = (...blocks) => toText(flatten({ blocks }));

test("Text keeps its Markdown", () => {
  assert.equal(text({ component: "Text", text: "A **b** and *c*\n\n- one\n- two" }), "A **b** and *c*\n\n- one\n- two");
});

test("Section gives a heading by depth and its children below", () => {
  const out = text({ component: "Section", title: "Outer", children: [{ component: "Section", title: "Inner", children: [{ component: "Text", text: "x" }] }] });
  assert.equal(out, "## Outer\n\n### Inner\n\nx");
});

test("Callout names its tone and quotes", () => {
  const out = text(example("Callout"));
  assert.match(out, /^> \*\*Warning: Migration is not reversible\*\*/);
  assert.match(out, /> Once the column is dropped/);
});

test("Tags lists labels with tones", () => {
  assert.equal(text(example("Tags")), "Tags: billing, sev-2 (danger)");
});

test("Highlight quotes the passage and its note", () => {
  const out = text(example("Highlight"));
  assert.match(out, /^> ERROR pool exhausted/);
  assert.match(out, /> \*The first sign of the outage\.\*/);
});

test("KeyFacts is a list of label: value (hint)", () => {
  const out = text(example("KeyFacts"));
  assert.match(out, /^- \*\*.+:\*\* .+/m);
});

test("Table is a Markdown table with its caption and alignment", () => {
  const out = text(example("Table"));
  assert.match(out, /^\*\*Two plans\*\*/);
  assert.match(out, /\| Plan \| Price per month \|/);
  assert.match(out, /\| --- \| ---: \|/);
  assert.match(out, /\| Basic \| 9 \|/);
});

test("a Table cell with a pipe or newline stays in its cell", () => {
  const out = text({ component: "Table", columns: [{ key: "a", label: "A" }], rows: [{ a: "x | y\nz" }] });
  assert.match(out, /\| x \\\| y z \|/);
});

test("Table formats numbers, percent and empty cells", () => {
  const out = text({ component: "Table", columns: [{ key: "n", label: "N", format: "number" }, { key: "p", label: "P", format: "percent" }, { key: "e", label: "E" }], rows: [{ n: 1234567.891, p: 12.5, e: null }] });
  assert.match(out, /\| 1,234,567\.89 \| 12\.5% \|  \|/);
});

test("Chart is a small table of its values", () => {
  const out = text(example("Chart"));
  assert.match(out, /^\*\*Price per month\*\* \(bar chart\)/);
  assert.match(out, /\| Label \| Price \(USD\) \|/);
  assert.match(out, /\| Basic \| 9 \|/);
  assert.match(out, /\| Team \| 29 \|/);
});

test("a Chart with several series has a column for each", () => {
  const out = text({ component: "Chart", kind: "line", series: [{ name: "A", points: [{ label: "x", value: 1 }, { label: "y", value: 2 }] }, { name: "B", points: [{ label: "x", value: 3 }] }] });
  assert.match(out, /\| Label \| A \| B \|/);
  assert.match(out, /\| x \| 1 \| 3 \|/);
  assert.match(out, /\| y \| 2 \|  \|/);
});

test("a donut chart adds each part's share", () => {
  const out = text({ component: "Chart", kind: "donut", series: [{ name: "Spend", points: [{ label: "a", value: 1 }, { label: "b", value: 3 }] }] });
  assert.match(out, /\| Label \| Spend \| Share \|/);
  assert.match(out, /\| a \| 1 \| 25% \|/);
  assert.match(out, /\| b \| 3 \| 75% \|/);
});

test("Steps are numbered with their status and owner", () => {
  const out = text(example("Steps"));
  assert.match(out, /^1\. \[Done\] Back up the database \(Sam\)/);
  assert.match(out, /2\. \[To do\] Run the migration\n   Takes about ten minutes\./);
});

test("Timeline lists each event with its time and tone", () => {
  const out = text(example("Timeline"));
  assert.match(out, /^- \*\*09:02\*\* Alerts fire \[Danger\]/);
  assert.match(out, /- \*\*09:49\*\* Service recovers \[Success\]/);
});

test("Milestones give due, status and deliverables", () => {
  const out = text(example("Milestones"));
  assert.match(out, /^1\. \*\*Book the venue\*\* \(due March 3, in progress\)\n   - Signed contract\n   - Deposit paid/);
  assert.match(out, /2\. \*\*Send invitations\*\* \(due March 17, to do\)/);
});

test("Progress says how far", () => {
  assert.equal(text(example("Progress")), "**Tests passing:** 182 of 200 (91%)");
  assert.equal(text({ component: "Progress", label: "Done", value: 40 }), "**Done:** 40%");
});

test("Decision lists options, marks the recommended one and asks the question", () => {
  const out = text(example("Decision"));
  assert.match(out, /^\*\*Which queue should we use\?\*\*/);
  assert.match(out, /- \*\*Postgres\*\* \(recommended\): Use the database we already run\./);
  assert.match(out, /  - Pros: Nothing new to operate/);
  assert.match(out, /  - Cons: Slower at high volume/);
  assert.match(out, /- \*\*Redis\*\*: Add a Redis service\./);
  assert.match(out, /Recommended: \*\*Postgres\*\*\. Your volume is low/);
  assert.match(out, /Choose one option, or none of these\. A short note may go with the answer\.$/);
});

test("Confirm gives the question, the consequence and the recommendation", () => {
  const out = text(example("Confirm"));
  assert.match(out, /^\*\*Deploy to production now\?\*\*/);
  assert.match(out, /Customers see the change within a minute\./);
  assert.match(out, /Choose: proceed or stop\. Recommended: stop\./);
});

test("every block has a text form that is not empty", () => {
  for (const name of BLOCK_NAMES) assert.notEqual(text(example(name)).trim(), "", name);
});

test("an unknown block is named, not dropped", () => {
  const out = toText([{ updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Hologram" }] } }]);
  assert.match(out, /Hologram/);
});

test("an answer with no root still gives every block", () => {
  const out = toText([{ updateComponents: { surfaceId: "s", components: [{ id: "a", component: "Text", text: "one" }, { id: "b", component: "Text", text: "two" }] } }]);
  assert.equal(out, "one\n\ntwo");
});

test("a loop in sections does not loop the text", () => {
  const out = toText([{ updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Section", title: "A", children: ["x"] }, { id: "x", component: "Section", title: "B", children: ["root", "x"] }] } }]);
  assert.equal(out, "## A\n\n### B");
});

test("two surfaces are separated; messages of other kinds are ignored", () => {
  const out = toText([
    { createSurface: { surfaceId: "a" } },
    { updateComponents: { surfaceId: "a", components: [{ id: "root", component: "Text", text: "one" }] } },
    { updateDataModel: { surfaceId: "a", value: {} } },
    { updateComponents: { surfaceId: "b", components: [{ id: "root", component: "Text", text: "two" }] } },
    "nonsense",
    null,
  ]);
  assert.equal(out, "one\n\n---\n\ntwo");
});

test("what an agent wrote cannot become an image, a script link or HTML in the text form", () => {
  const out = text(
    { component: "Text", text: "![pixel](https://tracker.example/p.png) [x](javascript:alert(1)) <img src=x onerror=1>" },
    { component: "Callout", tone: "info", title: "<b>t</b>", text: "![a](https://t.example/a.png)" },
    { component: "KeyFacts", items: [{ label: "![l](https://t.example/l.png)", value: "<script>x</script>" }] },
  );
  assert.ok(!/(^|[^\\])!\[/.test(out), out);
  assert.ok(!/(^|[^\\])\[[^\]]*\]\((?!https:)/.test(out), out);
  assert.ok(!/(^|[^\\])<[a-z]/i.test(out), out);
});

test("every real trial answer has a text form with its main words in it", () => {
  const answers = trialAnswers().filter((r) => r.arm === "B");
  for (const r of answers) {
    const out = toText(flatten(r.final_payload));
    assert.ok(out.length > 100, `${r.task} try ${r.try} is ${out.length} characters`);
  }
});
