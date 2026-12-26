// What a React host's list of messages means for the canvas.

import assert from "node:assert/strict";
import { test } from "node:test";
import { planFeed } from "../../react/feed.js";

const a = { version: "v1.0", createSurface: { surfaceId: "s" } };
const b = { version: "v1.0", updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Text", text: "one" }] } };
const c = { version: "v1.0", updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Text", text: "two" }] } };

test("the first list is all new", () => {
  assert.deepEqual(planFeed([], [a, b]), { reset: false, add: [a, b] });
});

test("a list that grew sends only its tail", () => {
  assert.deepEqual(planFeed([a, b], [a, b, c]), { reset: false, add: [c] });
});

test("the same list sends nothing", () => {
  assert.deepEqual(planFeed([a, b], [a, b]), { reset: false, add: [] });
});

test("rebuilt objects with the same content count as the same messages", () => {
  assert.deepEqual(planFeed([a, b], [structuredClone(a), structuredClone(b), c]), { reset: false, add: [c] });
});

test("a shorter list starts again", () => {
  assert.deepEqual(planFeed([a, b, c], [a, b]), { reset: true, add: [a, b] });
});

test("a list with a different earlier message starts again", () => {
  assert.deepEqual(planFeed([a, b], [a, c, c]), { reset: true, add: [a, c, c] });
});

test("an emptied list clears the canvas", () => {
  assert.deepEqual(planFeed([a], []), { reset: true, add: [] });
});
