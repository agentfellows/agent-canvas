// Decision and Confirm: the recommendation is marked and selected, nothing
// is sent until the person chooses, and the event carries the choice.

import { all, canvasWith, textOf } from "./dom.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { flatten } from "../renderer/kit/flatten.js";
import { example } from "./fixtures.js";

const decisionMessages = () => flatten({ blocks: [example("Decision")] }, { surfaceId: "s1" });
const confirmMessages = () => flatten({ blocks: [example("Confirm")] }, { surfaceId: "s1" });

/** Collects the canvas-action events a canvas raises. */
function listen(canvas) {
  const events = [];
  canvas.addEventListener("canvas-action", (e) => events.push(e));
  return events;
}

const press = (el) => el.dispatchEvent(new Event("click", { bubbles: true }));

test("a Decision marks and selects the recommended option, and sends nothing yet", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  const radios = all(canvas, 'input[type="radio"]');
  assert.equal(radios.length, 2);
  assert.deepEqual(radios.map((r) => Boolean(r.checked)), [true, false]);
  assert.equal(all(canvas, ".badge").length, 1);
  assert.match(all(canvas, ".badge")[0].textContent, /Recommended/);
  assert.equal(all(canvas, ".option.recommended").length, 1);
  assert.equal(events.length, 0);
  assert.match(all(canvas, "button")[0].textContent, /Choose this/);
});

test("the options are one radio group, named for the block, so the arrow keys move between them", async () => {
  const canvas = await canvasWith(decisionMessages());
  const names = new Set(all(canvas, 'input[type="radio"]').map((r) => r.getAttribute("name")));
  assert.equal(names.size, 1);
  assert.ok(all(canvas, "fieldset legend").length === 1);
});

test("choosing the recommendation raises decide with the block's ids and the option's id", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  press(all(canvas, "button")[0]);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "canvas-action");
  // That it bubbles out of the shadow root to the page is checked in a real
  // browser by renderer/shots.mjs; the test DOM does not model it.
  assert.deepEqual(events[0].detail, { name: "decide", surfaceId: "s1", sourceComponentId: "root", context: { choice: "pg" } });
});

test("choosing another option sends that option", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  const redis = all(canvas, 'input[value="redis"]')[0];
  // A browser unchecks the others in a radio group by itself; this DOM does not.
  all(canvas, 'input[value="pg"]')[0].checked = false;
  redis.checked = true;
  redis.dispatchEvent(new Event("change", { bubbles: true }));
  press(all(canvas, "button")[0]);
  assert.equal(events[0].detail.context.choice, "redis");
});

test("Enter on an option sends the choice", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  const radio = all(canvas, 'input[type="radio"]')[0];
  radio.dispatchEvent(new Event("keydown", { bubbles: true }));
  assert.equal(events.length, 0, "other keys do nothing");
  const enter = new Event("keydown", { bubbles: true, cancelable: true });
  Object.assign(enter, { key: "Enter" });
  radio.dispatchEvent(enter);
  assert.equal(events.length, 1);
  assert.equal(events[0].detail.context.choice, "pg");
});

test("after the choice the block shows it, read only, and cannot send again", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  press(all(canvas, "button")[0]);
  assert.equal(all(canvas, "button").length, 0);
  assert.equal(all(canvas, "input").length, 0);
  assert.match(textOf(canvas), /Chosen: Postgres \(the recommendation\)/);
  assert.equal(all(canvas, ".option.chosen").length, 1);
  assert.equal(events.length, 1);
});

test("a choice that is not the recommendation is shown as chosen without that note", async () => {
  const canvas = await canvasWith(decisionMessages());
  assert.equal(canvas.settle("root", "redis"), true);
  assert.match(textOf(canvas), /Chosen: Redis/);
  assert.doesNotMatch(textOf(canvas), /Chosen: Redis \(the recommendation\)/);
});

test("settle shows a choice made earlier, raises no event, and refuses a choice the block does not offer", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  assert.equal(canvas.settle("root", "nope"), false);
  assert.equal(all(canvas, "button").length, 1);
  assert.equal(canvas.settle("root", "pg"), true);
  assert.equal(all(canvas, "button").length, 0);
  assert.equal(events.length, 0);
});

test("a choice settled before its block arrives is shown when it does", async () => {
  const canvas = await canvasWith([]);
  canvas.settle("root", "pg");
  for (const m of decisionMessages()) canvas.receive(m);
  assert.match(textOf(canvas), /Chosen: Postgres/);
});

test("a Decision whose recommendation names no option selects nothing and waits", async () => {
  const messages = flatten({ blocks: [{ ...example("Decision"), recommended: "ghost" }] });
  const canvas = await canvasWith(messages);
  assert.deepEqual(all(canvas, 'input[type="radio"]').map((r) => Boolean(r.checked)), [false, false]);
  assert.equal(all(canvas, "button")[0].hasAttribute("disabled"), true);
});

test("a Confirm offers Proceed and Stop, marks the recommended one and sends nothing yet", async () => {
  const canvas = await canvasWith(confirmMessages());
  const events = listen(canvas);
  const buttons = all(canvas, "button");
  assert.deepEqual(buttons.map((b) => b.textContent.trim()), ["Proceed", "Stop"]);
  assert.deepEqual(buttons.map((b) => b.classList.contains("primary")), [false, true], "the example recommends stop");
  assert.equal(all(canvas, ".badge").length, 1);
  assert.equal(events.length, 0);
});

test("pressing Stop raises confirm with the choice, then the block is settled", async () => {
  const canvas = await canvasWith(confirmMessages());
  const events = listen(canvas);
  press(all(canvas, "button")[1]);
  assert.deepEqual(events[0].detail, { name: "confirm", surfaceId: "s1", sourceComponentId: "root", context: { choice: "stop" } });
  assert.equal(all(canvas, "button").length, 0);
  assert.match(textOf(canvas), /Chosen: Stop \(the recommendation\)/);
});

test("pressing Proceed against the recommendation says nothing about a recommendation", async () => {
  const canvas = await canvasWith(confirmMessages());
  const events = listen(canvas);
  press(all(canvas, "button")[0]);
  assert.equal(events[0].detail.context.choice, "proceed");
  assert.match(textOf(canvas), /Chosen: Proceed/);
  assert.doesNotMatch(textOf(canvas), /the recommendation/);
});

test("a settled block stays settled when the answer keeps streaming in", async () => {
  const canvas = await canvasWith(flatten({ blocks: [example("Decision"), { component: "Text", text: "More" }] }, { surfaceId: "s1" }));
  press(all(canvas, "button")[0]);
  canvas.receive({ updateComponents: { surfaceId: "s1", components: [{ id: "text_1", component: "Text", text: "More, changed" }] } });
  assert.equal(all(canvas, "button").length, 0);
  assert.match(textOf(canvas), /More, changed/);
});

test("a block redrawn only when its own data changes keeps the person's selection", async () => {
  const canvas = await canvasWith(flatten({ blocks: [example("Decision"), { component: "Text", text: "More" }] }, { surfaceId: "s1" }));
  const redis = all(canvas, 'input[value="redis"]')[0];
  redis.checked = true;
  redis.dispatchEvent(new Event("change", { bubbles: true }));
  canvas.receive({ updateComponents: { surfaceId: "s1", components: [{ id: "text_1", component: "Text", text: "Changed" }] } });
  assert.equal(all(canvas, 'input[value="redis"]')[0], redis, "the same element, not a new one");
  assert.equal(all(canvas, 'input[value="redis"]')[0].checked, true);
});
