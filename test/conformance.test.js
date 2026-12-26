// @ts-nocheck  The cases are loosely typed data read from a file, and many are deliberately wrong inputs.
// catalog/conformance.json is the contract another implementation must pass.
// This test runs every case through the kit and the renderer's text form and
// compares exactly, so the file and the code cannot drift apart. A second
// check, `node catalog/conformance.mjs --check`, says the file is the one the
// generator would write now.

import assert from "node:assert/strict";
import { test } from "node:test";
import { check, choiceMessage, ChoiceError, CATALOG_ID, EMPTY_FALLBACK, flatten, MAX_ERRORS, salvage } from "../kit/index.js";
import { LIMITS } from "../kit/catalog.js";
import { NOTE_MAX } from "../renderer/choice-context.js";
import { toText } from "../renderer/text.js";
import { readJson, results } from "./fixtures.js";

const file = readJson("catalog/conformance.json");

const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : a.code < b.code ? -1 : a.code > b.code ? 1 : 0);
const NAMES = ["check", "flatten", "text", "choice", "salvage"];

test("the file says which catalog it belongs to, and the constants are the kit's", () => {
  assert.equal(file.catalogId, CATALOG_ID);
  assert.equal(file.catalogId, results.catalogId);
  assert.equal(file.conformance, 1);
  assert.deepEqual(file.constants, { limits: LIMITS, noteMax: NOTE_MAX, messageLimit: MAX_ERRORS, emptyFallback: EMPTY_FALLBACK, a2uiVersion: "v1.0", defaultSurfaceId: "answer" });
});

test("every case has a name that is its own, and a reason", () => {
  for (const kind of NAMES) {
    assert.ok(file[kind].length > 0, `${kind} has cases`);
    const names = file[kind].map((c) => c.name);
    assert.equal(new Set(names).size, names.length, `${kind}: names are unique`);
    for (const c of file[kind]) {
      assert.match(c.name, /^[a-z0-9_]+$/, c.name);
      assert.ok(typeof c.why === "string" && c.why.length > 0, `${kind}/${c.name} says why`);
    }
  }
});

test("check: every case gives the problems the file expects, by path and code", () => {
  for (const c of file.check) {
    const result = check(c.input);
    assert.equal(result.ok, c.ok, c.name);
    if (c.ok) {
      assert.deepEqual(result.problems, [], c.name);
      assert.deepEqual(result.errors, [], c.name);
    } else {
      const got = result.problems.map(({ path, code }) => ({ path, code })).sort(byPath);
      assert.deepEqual(got, c.errors, c.name);
      // The problems come with a sentence for a model, and the list a model reads is capped.
      for (const p of result.problems) assert.ok(p.message.length > 0, `${c.name}: ${p.code} has a message`);
      assert.ok(result.errors.length <= MAX_ERRORS + 1, c.name);
    }
  }
});

test("check: the codes in the file are the codes the kit gives, no more and no fewer", () => {
  const used = new Set(file.check.flatMap((c) => (c.ok ? [] : c.errors.map((e) => e.code))));
  const listed = new Set(Object.keys(file.errorCodes));
  for (const code of used) assert.ok(listed.has(code), `${code} is described`);
  // `invalid` is the catch-all no case reaches; every other code has a case.
  for (const code of listed) if (code !== "invalid") assert.ok(used.has(code), `${code} has a case`);
});

test("check: the paths are JSON Pointers", () => {
  for (const c of file.check) for (const e of c.ok ? [] : c.errors) assert.match(e.path, /^(\/[^/]*)*$/, `${c.name}: ${e.path}`);
});

test("check: a long list of problems is cut for the model, and counted", () => {
  const c = file.check.find((x) => x.name === "many_problems_are_all_listed");
  const result = check(c.input);
  assert.equal(result.problems.length, 20);
  assert.equal(result.errors.length, MAX_ERRORS + 1);
  assert.match(result.errors.at(-1), /^\.\.\.and 8 more problems/);
});

test("check: the message of a second question tells the model what to do", () => {
  const c = file.check.find((x) => x.name === "second_question_decision_and_confirm");
  assert.match(check(c.input).errors.join("\n"), /Show one question, wait for the person's answer, then show the next/);
});

test("flatten: the messages are exactly the file's, ids included", () => {
  for (const c of file.flatten) assert.deepEqual(flatten(c.input, c.options ?? {}), c.messages, c.name);
});

test("flatten: running it twice gives the same ids", () => {
  for (const c of file.flatten) assert.deepEqual(flatten(structuredClone(c.input), c.options ?? {}), flatten(c.input, c.options ?? {}), c.name);
});

test("text: the Markdown is exactly the file's", () => {
  for (const c of file.text) assert.equal(toText(c.messages ?? flatten(c.input)), c.text, c.name);
});

test("choice: the message, or the error code, is exactly the file's", () => {
  for (const c of file.choice) {
    const messages = flatten(c.input, c.surfaceId === undefined ? {} : { surfaceId: c.surfaceId });
    if (c.message !== undefined) {
      assert.equal(choiceMessage(c.action, messages), c.message, c.name);
    } else {
      assert.ok(file.choiceErrorCodes[c.error], `${c.name}: ${c.error} is described`);
      assert.throws(
        () => choiceMessage(c.action, messages),
        (error) => error instanceof ChoiceError && error.code === c.error,
        c.name,
      );
    }
  }
});

test("choice: every error code has a case", () => {
  const used = new Set(file.choice.filter((c) => c.error).map((c) => c.error));
  for (const code of Object.keys(file.choiceErrorCodes)) assert.ok(used.has(code), `${code} has a case`);
});

test("salvage: the words, and the fallback's text, are exactly the file's", () => {
  for (const c of file.salvage) {
    const words = salvage(c.input);
    assert.equal(words, c.salvage, c.name);
    assert.equal(toText(flatten({ blocks: [{ component: "Text", text: words }] })), c.fallbackText, c.name);
    // Whatever failed, a fallback is itself a valid answer, and never empty.
    assert.equal(check({ blocks: [{ component: "Text", text: words }] }).ok, true, c.name);
    assert.notEqual(c.fallbackText, "", c.name);
  }
});

test("salvage: the cut counts characters, so a lot of emoji is not cut early", () => {
  // 6,000 emoji are 12,000 in UTF-16 units but 6,000 characters, under the limit.
  const words = salvage({ blocks: [{ component: "Text", text: "😀".repeat(6000) }] });
  assert.equal([...words].length, 6001);
  assert.ok(!words.endsWith("…"));
});
