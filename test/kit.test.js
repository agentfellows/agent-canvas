// @ts-nocheck  These tests poke at deliberately wrong inputs and loosely typed replies, so TypeScript's checks would only get in the way.
// The kit: check, answer, choice, instructions and the tool shapes.

import assert from "node:assert/strict";
import { test } from "node:test";
import Ajv2020 from "ajv/dist/2020.js";
import {
  answer,
  anthropicShowTool,
  check,
  choiceMessage,
  ChoiceError,
  EMPTY_FALLBACK,
  fullInputSchema,
  instructions,
  MAX_ERRORS,
  mcpAwaitChoiceTool,
  mcpShowTool,
  openaiShowTool,
  salvage,
} from "../kit/index.js";
import { BLOCK_NAMES, example, readJson } from "./fixtures.js";

const decision = () => ({
  component: "Decision",
  question: "Which database should we use?",
  options: [
    { id: "pg", title: "Postgres" },
    { id: "sqlite", title: "SQLite" },
  ],
  recommended: "pg",
  why: "You already run it.",
});
const confirm = () => ({ component: "Confirm", question: "Ship it now?", recommended: "stop" });
const text = (t = "Hello.") => ({ component: "Text", text: t });

// ------------------------------------------------------------------ check

test("check accepts the catalog's own example of every block", () => {
  for (const name of BLOCK_NAMES) {
    const result = check({ blocks: [example(name)] });
    assert.deepEqual(result.errors, [], name);
    assert.equal(result.ok, true);
  }
});

test("check says what is wrong, where, and what is allowed", () => {
  const cases = [
    [{ blocks: [{ component: "Nope" }] }, /blocks\[0\].*no block called "Nope".*one of Section, Text/],
    [{ blocks: [{ text: "x" }] }, /blocks\[0\].*needs a "component"/],
    [{ blocks: [{ component: "Callout", tone: "loud", text: "x" }] }, /blocks\[0\] \(Callout\)\.tone: must be one of "info", "success", "warning", "danger", but is "loud"/],
    [{ blocks: [{ component: "Callout", tone: "info" }] }, /blocks\[0\] \(Callout\)\.text: this is required but missing\. The properties allowed here are: component \(required\), tone \(required\), title, text \(required\)/],
    [{ blocks: [{ component: "Callout", tone: "info", text: "x", colour: "red" }] }, /\.colour: this property is not allowed here/],
    [{ blocks: [{ component: "Callout", tone: "info", text: 5 }] }, /\.text: must be a string, but is a number/],
    [{ blocks: [] }, /blocks: must have at least 1 item, but has 0/],
    [{}, /blocks: this is required but missing/],
    ["hello", /the input: must be an object, but is a string/],
    [{ blocks: [text("x".repeat(10001))] }, /text: is too long\. It may have at most 10000 characters/],
    [{ blocks: [{ component: "Decision", question: "q", options: [{ id: "a b", title: "A" }, { id: "b", title: "B" }], recommended: "b", why: "w" }] }, /options\[0\]\.id: "a b" is not allowed/],
    [{ blocks: [{ component: "Section", title: "S", children: [{ component: "Text" }] }] }, /blocks\[0\] \(Section\)\.children\[0\] \(Text\)\.text: this is required/],
  ];
  for (const [input, pattern] of cases) {
    const result = check(input);
    assert.equal(result.ok, false, JSON.stringify(input).slice(0, 60));
    assert.ok(result.errors.some((e) => pattern.test(e)), `${pattern}\n${result.errors.join("\n")}`);
  }
});

test("check refuses a recommendation that is not an option, and repeated option ids", () => {
  const wrong = { ...decision(), recommended: "mongo" };
  const a = check({ blocks: [wrong] });
  assert.match(a.errors[0], /recommended: "mongo" is not one of the option ids\. It must be exactly one of: "pg", "sqlite"/);

  const twice = { ...decision(), options: [{ id: "pg", title: "A" }, { id: "pg", title: "B" }] };
  assert.match(check({ blocks: [twice] }).errors[0], /ids must be different.*"pg" appears more than once/);
});

test("check reports a wrong recommendation together with other mistakes, in one round", () => {
  const result = check({ blocks: [{ ...decision(), recommended: "mongo" }, { component: "Callout", tone: "loud", text: "x" }] });
  assert.equal(result.errors.length, 2);
});

test("check holds the limits the schema cannot: blocks in all, chart points in all", () => {
  const section = (n) => ({ component: "Section", title: "S", children: Array.from({ length: n }, () => text()) });
  // Three sections of 100: three blocks at the top and 300 inside, which is over 200 in all.
  const many = check({ blocks: [section(100), section(100), section(100)] });
  assert.equal(many.ok, false);
  assert.match(many.errors[0], /at most 200 blocks in all.*this one has 303/);

  const points = (n) => Array.from({ length: n }, (_, i) => ({ label: `p${i}`, value: i }));
  const chart = (n) => ({ component: "Chart", kind: "line", series: [{ name: "a", points: points(n) }, { name: "b", points: points(n) }] });
  assert.equal(check({ blocks: [chart(500)] }).ok, true);
  assert.match(check({ blocks: [chart(501)] }).errors[0], /at most 1000 points.*has 1002/);

  const rows = Array.from({ length: 501 }, (_, i) => ({ n: i }));
  const table = { component: "Table", columns: [{ key: "n", label: "N" }], rows };
  assert.match(check({ blocks: [table] }).errors[0], /rows: must have at most 500 items, but has 501/);
});

test("check deduplicates and caps its errors", () => {
  const blocks = Array.from({ length: 40 }, () => ({ component: "Callout", tone: "loud", text: "x" }));
  const errors = check({ blocks }).errors;
  assert.equal(errors.length, MAX_ERRORS + 1);
  assert.match(errors.at(-1), /^\.\.\.and 28 more problems/);
  assert.equal(new Set(errors).size, errors.length);
});

// ----------------------------------------------------------------- answer

test("answer: a good call is ok, with A2UI messages and the text form", () => {
  const result = answer({ blocks: [decision()] }, { surfaceId: "s1" });
  assert.equal(result.kind, "ok");
  assert.equal(result.messages[0].createSurface.surfaceId, "s1");
  assert.equal(result.messages[1].updateComponents.components[0].id, "root");
  assert.match(result.text, /Which database should we use\?/);
});

test("answer: a first failure asks for a repair, with the errors for the tool result", () => {
  const result = answer({ blocks: [{ component: "Nope" }] }, { attempt: 1 });
  assert.equal(result.kind, "repair");
  assert.ok(result.errors.length > 0);
  assert.match(result.message, /nothing was shown.*call show again/s);
  assert.match(result.message, /- blocks\[0\]/);
});

test("answer: a second failure falls back to the agent's words as one Text block", () => {
  const broken = {
    blocks: [
      { component: "Callout", tone: "loud", title: "Heads up", text: "The migration cannot be undone." },
      { component: "Steps", items: [{ title: "Back up", status: "finished" }, { title: "Migrate" }] },
    ],
  };
  const result = answer(broken, { attempt: 2, surfaceId: "s2" });
  assert.equal(result.kind, "fallback");
  const components = result.messages[1].updateComponents.components;
  assert.equal(components.length, 1);
  assert.equal(components[0].component, "Text");
  assert.match(result.text, /Heads up\. The migration cannot be undone\./);
  assert.match(result.text, /Back up\. Migrate\./);
  assert.doesNotMatch(result.text, /loud|finished/, "labels for the renderer are not words");
  assert.ok(result.errors.length > 0);
  // The fallback is itself a valid answer.
  assert.equal(check({ blocks: [{ component: "Text", text: components[0].text }] }).ok, true);
});

test("answer: a fallback is never empty, whatever came in", () => {
  const nothing = [undefined, null, "", 0, [], {}, { blocks: [] }, { blocks: [null, 7, {}] }, { blocks: [{ component: "Nope" }] }, { blocks: "x" }, { foo: { bar: "" } }];
  for (const input of nothing) {
    const result = answer(input, { attempt: 2 });
    assert.equal(result.kind, "fallback", JSON.stringify(input));
    assert.ok(result.text.trim().length > 0, JSON.stringify(input));
    assert.equal(result.messages.length, 2);
    assert.equal(result.messages[1].updateComponents.components[0].text.trim().length > 0, true);
  }
  assert.equal(salvage({ blocks: [] }), EMPTY_FALLBACK);
});

test("answer: a fallback of a huge broken answer still fits a Text block", () => {
  const huge = { blocks: [{ component: "Text", text: "x".repeat(50000), extra: true }] };
  const result = answer(huge, { attempt: 2 });
  assert.equal(result.kind, "fallback");
  const t = result.messages[1].updateComponents.components[0].text;
  assert.ok(t.length <= 10000);
  assert.equal(check({ blocks: [{ component: "Text", text: t }] }).ok, true);
});

test("answer: an input given as plain text is salvaged too", () => {
  assert.match(answer("Here is my answer.", { attempt: 2 }).text, /Here is my answer\./);
});

// ----------------------------------------------------------------- choice

const surface = (block) => answer({ blocks: [block] }, { surfaceId: "s1" }).messages;
const action = (name, componentId, choice, surfaceId = "s1") => ({ name, surfaceId, sourceComponentId: componentId, context: { choice } });

test("choice: the recommendation is named as such", () => {
  assert.equal(
    choiceMessage(action("decide", "root", "pg"), surface(decision())),
    "You asked: Which database should we use? The person chose: Postgres [pg] (your recommendation).",
  );
});

test("choice: another option says what was recommended", () => {
  assert.equal(
    choiceMessage(action("decide", "root", "sqlite"), surface(decision())),
    "You asked: Which database should we use? The person chose: SQLite [sqlite] (you recommended Postgres).",
  );
});

test("choice: a Confirm, for and against its recommendation", () => {
  const messages = surface(confirm());
  assert.equal(choiceMessage(action("confirm", "root", "stop"), messages), "You asked: Ship it now? The person chose: Stop [stop] (your recommendation).");
  assert.equal(choiceMessage(action("confirm", "root", "proceed"), messages), "You asked: Ship it now? The person chose: Go ahead [proceed] (you recommended Stop).");
});

test("choice: a question without a closing mark gets a full stop", () => {
  const block = { ...decision(), question: "Pick a database" };
  assert.match(choiceMessage(action("decide", "root", "pg"), surface(block)), /^You asked: Pick a database\. The person chose/);
});

test("choice: finds a block inside a section by its id", () => {
  const messages = answer({ blocks: [{ component: "Section", title: "S", children: [text(), decision()] }] }, { surfaceId: "s1" }).messages;
  const id = messages[1].updateComponents.components.find((c) => c.component === "Decision").id;
  assert.match(choiceMessage(action("decide", id, "pg"), messages), /Postgres \[pg\]/);
});

test("choice: unknown blocks, options, actions and surfaces are errors, never guesses", () => {
  const messages = surface(decision());
  const bad = [
    [action("decide", "nope", "pg"), /no block "nope" on the surface "s1"/],
    [action("decide", "root", "mongo"), /"mongo" is not an option of "root"\. The options are: "pg", "sqlite"/],
    [action("confirm", "root", "pg"), /"confirm" is for a Confirm, but "root" is a Decision/],
    [action("decide", "root", "proceed"), /not an option/],
    [action("vote", "root", "pg"), /"vote" is not one the canvas raises/],
    [action("decide", "root", "pg", "other"), /no block "root" on the surface "other"/],
    [{ name: "decide" }, /needs a name, a surfaceId/],
    [null, /needs a name/],
  ];
  for (const [input, pattern] of bad) assert.throws(() => choiceMessage(input, messages), (e) => e instanceof ChoiceError && pattern.test(e.message), String(pattern));
  assert.throws(() => choiceMessage(action("decide", "root", "stop"), surface(confirm())), ChoiceError);
});

// ------------------------------------------------------- instructions, tools

test("instructions come from the catalog's file, with the notes added", () => {
  const catalog = readJson("catalog/results.json").instructions;
  const text = instructions();
  assert.ok(text.startsWith("# Showing results with agent-canvas"));
  assert.match(text, /### Decision/);
  assert.match(text, /await_choice/);
  assert.ok(catalog.includes(text.split("\n\n## How to send blocks")[0].slice(0, 500)));
  assert.doesNotMatch(instructions({ awaitChoice: false }), /await_choice/);
  assert.match(instructions({ schema: true }), /"\$defs"/);
  assert.doesNotMatch(instructions({ schema: true }), /agent-canvas\.example/);
});

test("the tool shapes carry the same name and description, and schemas that work", () => {
  const mcp = mcpShowTool();
  const anthropic = anthropicShowTool();
  const openai = openaiShowTool();
  assert.equal(mcp.name, "show");
  assert.equal(anthropic.name, "show");
  assert.equal(openai.type, "function");
  assert.equal(openai.function.name, "show");
  assert.equal(mcp.description, anthropic.description);
  assert.equal(mcp.description, openai.function.description);
  assert.match(mcp.description, /decision|plan|timeline/i);

  // Full for MCP and Anthropic, the outline for OpenAI-style, as tool.js says.
  assert.deepEqual(mcp.inputSchema, fullInputSchema());
  assert.deepEqual(anthropic.input_schema, fullInputSchema());
  assert.equal(openai.function.parameters.properties.blocks.items.properties.component.type, "string");
  assert.deepEqual(openaiShowTool({ outline: false }).function.parameters, fullInputSchema());
  assert.deepEqual(mcpShowTool({ outline: true }).inputSchema, openai.function.parameters);

  assert.equal(mcp.inputSchema.$id, undefined);
  assert.equal(mcp.inputSchema.$schema, undefined);
});

test("every tool schema compiles and accepts a good call; the full one refuses a bad one", () => {
  const good = { blocks: [decision(), text()] };
  const bad = { blocks: [{ component: "Nope" }] };
  const ajv = new Ajv2020({ strict: false, discriminator: true });
  for (const [name, schema] of [
    ["mcp", mcpShowTool().inputSchema],
    ["mcp outline", mcpShowTool({ outline: true }).inputSchema],
    ["anthropic", anthropicShowTool().input_schema],
    ["openai", openaiShowTool().function.parameters],
    ["openai full", openaiShowTool({ outline: false }).function.parameters],
  ]) {
    const validate = ajv.compile(schema);
    assert.equal(validate(good), true, name);
    if (!name.includes("outline") && name !== "openai") assert.equal(validate(bad), false, name);
  }
  const waiting = ajv.compile(mcpAwaitChoiceTool().inputSchema);
  assert.equal(waiting({ surfaceId: "canvas-1", timeoutSeconds: 5 }), true);
  assert.equal(waiting({ timeoutSeconds: 0 }), false);
});

test("check tells a model that wrote its blocks as text to send the array itself", () => {
  const errors = check({ blocks: '[{"component":"Text","text":"Hi"}]' }).errors;
  assert.match(errors[0], /^blocks: must be an array, but is a string\. Send the array itself as JSON, not text that contains it$/);
});

test("answer: a fallback reads inside blocks sent as text that holds JSON", () => {
  const input = { blocks: JSON.stringify([{ component: "Callout", tone: "loud", title: "Note", text: "Read me." }]) };
  const result = answer(input, { attempt: 2 });
  assert.equal(result.kind, "fallback");
  assert.equal(result.text.trim(), "Note. Read me.");
});

test("answer: blocks written as text that holds JSON are read, with a note", () => {
  const blocks = JSON.stringify([text("Hi"), decision()]);
  const result = answer({ blocks }, { surfaceId: "s1" });
  assert.equal(result.kind, "ok");
  assert.match(result.notes[0], /arrived as text that holds JSON/);
  assert.equal(result.messages[1].updateComponents.components.length, 3);
  assert.deepEqual(answer({ blocks: [text()] }).notes, [], "a proper call has no note");
});

test("answer: the text is still checked in full, and only that one slip is forgiven", () => {
  const wrong = JSON.stringify([{ ...decision(), recommended: "mongo" }]);
  const repair = answer({ blocks: wrong });
  assert.equal(repair.kind, "repair");
  assert.match(repair.errors[0], /^blocks\[0\] \(Decision\)\.recommended: "mongo"/, "the paths read as for a real array");
  assert.equal(answer({ blocks: "Just some words." }).kind, "repair");
  assert.equal(answer({ blocks: '{"component":"Text","text":"x"}' }).kind, "repair", "an object is not a list of blocks");
  assert.equal(answer({ blocks: "[1, 2" }).kind, "repair");
});

test("answer: a fallback of broken JSON text gives its words, not its braces", () => {
  // The brackets close in the wrong order, as a small model's often do.
  const broken = '[{"component": "Callout", "tone": "warning", "title": "Heads up", "text": "It \\"cannot\\" be undone."}, {"component": "Steps", "items": [{"title": "Back up", "status": "todo"}]}, {"component": "Decision", "options": [{"id": "a", "title": "A", "pros": ["Fast", "Cheap"]}]]]';
  const result = answer({ blocks: broken }, { attempt: 2 });
  assert.equal(result.kind, "fallback");
  assert.equal(result.text.trim(), 'Heads up. It "cannot" be undone. Back up. A. Fast. Cheap.');
});
