// Decision and Confirm: the recommendation is marked and selected, nothing
// is sent until the person chooses, and the event carries the choice.

import { all, canvasWith, textOf } from "./dom.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { flatten } from "../kit/flatten.js";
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

// ---------------------------------------------------------------------------
// RFC 0001, section 8: a way out of every decision, and a note with any choice.

const noteInput = (canvas) => all(canvas, "input.note-input")[0];
const typeNote = (canvas, value) => {
  noteInput(canvas).value = value;
  noteInput(canvas).dispatchEvent(new Event("input", { bubbles: true }));
};
const declineButton = (canvas) => all(canvas, "button").find((b) => b.textContent.trim() === "None of these");

test("every Decision draws a quiet None of these button after the options, which the agent did not add", async () => {
  const canvas = await canvasWith(decisionMessages());
  const decline = declineButton(canvas);
  assert.ok(decline, "the renderer adds it");
  assert.equal(decline.getAttribute("type"), "button", "a real button, so the keyboard reaches it");
  assert.equal(decline.hasAttribute("tabindex"), false, "in the natural tab order");
  assert.equal(decline.classList.contains("primary"), false, "secondary style: the recommendation keeps the emphasis");
  assert.equal(all(canvas, 'input[type="radio"]').length, 2, "it is not one of the agent's options");
  // After the options in document order.
  const radio = all(canvas, 'input[type="radio"]')[1];
  const order = all(canvas, "*"); // every element, in document order
  assert.ok(order.indexOf(decline) > order.indexOf(radio), "it follows the last option");
  assert.deepEqual(all(canvas, "button").map((b) => b.textContent.trim()), ["Choose this", "None of these"]);
});

test("None of these raises decide with choice null and declined true, then the block is settled", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  press(declineButton(canvas));
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].detail, { name: "decide", surfaceId: "s1", sourceComponentId: "root", context: { choice: null, declined: true } });
  assert.equal(Object.hasOwn(events[0].detail.context, "note"), false, "no note key when nothing was written");
  assert.equal(all(canvas, "button").length, 0);
  assert.equal(all(canvas, ".option.chosen").length, 0, "no option is marked chosen");
  assert.match(textOf(canvas), /Chosen: None of these/);
  press(all(canvas, "button")[0] ?? canvas); // nothing to press; a second answer is impossible
  assert.equal(events.length, 1);
});

test("a note goes with a chosen option as context.note, trimmed", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  assert.equal(all(canvas, "label").some((l) => l.textContent === "Add a note (optional)"), true);
  typeNote(canvas, "   Only if we can export later.  ");
  press(all(canvas, "button")[0]);
  assert.deepEqual(events[0].detail.context, { choice: "pg", note: "Only if we can export later." });
  assert.match(textOf(canvas), /Your note: Only if we can export later\./);
});

test("a note goes with None of these too, and an empty or blank note is left out", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  typeNote(canvas, "I want both.");
  press(declineButton(canvas));
  assert.deepEqual(events[0].detail.context, { choice: null, declined: true, note: "I want both." });
  assert.match(textOf(canvas), /Chosen: None of these/);
  assert.match(textOf(canvas), /Your note: I want both\./);

  const blank = await canvasWith(decisionMessages());
  const blankEvents = listen(blank);
  typeNote(blank, "    ");
  press(all(blank, "button")[0]);
  assert.deepEqual(blankEvents[0].detail.context, { choice: "pg" });
  assert.doesNotMatch(textOf(blank), /Your note/);
});

test("the note is capped at 1,000 characters, in the field and in what is sent", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  assert.equal(noteInput(canvas).getAttribute("maxlength"), "1000");
  typeNote(canvas, "x".repeat(1500));
  press(declineButton(canvas));
  assert.equal(events[0].detail.context.note.length, 1000);
});

test("a note that looks like markup is drawn and sent as plain text", async () => {
  const attack = '<img src=x onerror="alert(1)"><script>alert(2)</script> **bold** [a](https://evil.example)';
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  typeNote(canvas, attack);
  press(declineButton(canvas));
  assert.equal(events[0].detail.context.note, attack, "sent exactly as written");
  assert.match(textOf(canvas), /Your note: <img src=x onerror="alert\(1\)"><script>alert\(2\)<\/script> \*\*bold\*\* \[a\]\(https:\/\/evil\.example\)/);
  for (const tag of ["img", "script", "strong", "a"]) {
    assert.equal(all(canvas, `.settled-note ${tag}`).length, 0, `no <${tag}> was made from the note`);
  }
  assert.equal(all(canvas, ".settled-note").length, 1);
});

test("a host settles with None of these and a note, and the block shows both without raising an event", async () => {
  const canvas = await canvasWith(decisionMessages());
  const events = listen(canvas);
  assert.equal(canvas.settle("root", { choice: null, declined: true, note: "Not now." }), true);
  assert.equal(events.length, 0);
  assert.equal(all(canvas, "button").length, 0);
  assert.match(textOf(canvas), /Chosen: None of these/);
  assert.match(textOf(canvas), /Your note: Not now\./);
  assert.equal(all(canvas, ".option.chosen").length, 0);
  assert.deepEqual(canvas.settledFor("s1", "root"), { choice: null, declined: true, note: "Not now." });
});

test("a host settles a chosen option with a note, and a plain id still works", async () => {
  const withNote = await canvasWith(decisionMessages());
  assert.equal(withNote.settle("root", { choice: "redis", note: "Faster." }), true);
  assert.match(textOf(withNote), /Chosen: Redis/);
  assert.match(textOf(withNote), /Your note: Faster\./);
  const plain = await canvasWith(decisionMessages());
  assert.equal(plain.settle("root", "redis"), true);
  assert.match(textOf(plain), /Chosen: Redis/);
  assert.doesNotMatch(textOf(plain), /Your note/);
});

test("a Confirm keeps Proceed and Stop with no way out of its own, and takes a note", async () => {
  const canvas = await canvasWith(confirmMessages());
  assert.deepEqual(all(canvas, "button").map((b) => b.textContent.trim()), ["Proceed", "Stop"]);
  assert.equal(all(canvas, "label").some((l) => l.textContent === "Add a note (optional)"), true);
  const events = listen(canvas);
  typeNote(canvas, "Wait for Monday.");
  press(all(canvas, "button")[1]);
  assert.deepEqual(events[0].detail.context, { choice: "stop", note: "Wait for Monday." });
  assert.match(textOf(canvas), /Chosen: Stop \(the recommendation\)/);
  assert.match(textOf(canvas), /Your note: Wait for Monday\./);
});

test("a Confirm refuses None of these, which only a Decision offers", async () => {
  const canvas = await canvasWith(confirmMessages());
  assert.equal(canvas.settle("root", { choice: null, declined: true }), false);
});

test("a Confirm without a note sends only the choice", async () => {
  const canvas = await canvasWith(confirmMessages());
  const events = listen(canvas);
  press(all(canvas, "button")[0]);
  assert.deepEqual(events[0].detail.context, { choice: "proceed" });
});

// The host owns every effect (RFC 0001, section 8): nothing but a Decision or
// a Confirm may raise an action, and links only open in a new tab.
test("no block other than Decision and Confirm can raise an action", async () => {
  const { BLOCKS } = await import("../renderer/blocks/index.js");
  const { readFileSync, readdirSync } = await import("node:fs");
  const dir = new URL("../renderer/blocks/", import.meta.url);
  const users = readdirSync(dir).filter((f) => f.endsWith(".js") && /\bctx\.choose\b/.test(readFileSync(new URL(f, dir), "utf8")));
  assert.deepEqual(users, ["choice.js"], "only the file of Decision and Confirm may call ctx.choose");
  assert.ok(BLOCKS.Decision && BLOCKS.Confirm);

  // Every other block of the gallery, drawn and every control in it pressed.
  const others = ["Section", "Text", "Callout", "Tags", "Highlight", "KeyFacts", "Table", "Chart", "Steps", "Timeline", "Milestones", "Progress"];
  const canvas = await canvasWith(flatten({ blocks: others.map((name) => example(name)) }, { surfaceId: "s1" }));
  const events = listen(canvas);
  for (const el of all(canvas, "button, a, input, [role=button]")) {
    el.dispatchEvent(new Event("click", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  assert.equal(events.length, 0);
  for (const link of all(canvas, "a")) {
    assert.equal(link.getAttribute("target"), "_blank");
    assert.match(link.getAttribute("rel"), /noopener/);
  }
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
  assert.equal(canvas.settle("root", { choice: "nope" }), false);
  assert.equal(canvas.settle("root", { choice: "pg", declined: true }), false, "a declined answer has no option");
  assert.equal(canvas.settle("root", 42), false);
  assert.equal(all(canvas, "button").length, 2, "the choose button and the way out");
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
