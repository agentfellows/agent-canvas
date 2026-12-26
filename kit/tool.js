// The `show` tool, in the shapes people need: an MCP tool, an OpenAI-style
// function and an Anthropic-style tool. All three carry the same name and
// description. They differ only in the envelope each protocol wants, and in
// how much of the schema they carry.
//
// Which schema each shape gets, and why:
//
//   * MCP and Anthropic get the FULL schema (catalog/show.json). Claude
//     follows a large schema of nested `oneOf` and `$ref` well, and an MCP
//     client passes the schema to its model as it is.
//   * OpenAI-style gets the OUTLINE, the short schema the catalog trial used
//     for every model. "OpenAI-style" covers many servers (DeepSeek, Ollama,
//     vLLM and others), and some of them turn a schema into a grammar or
//     refuse a large one, while OpenAI's own strict mode forbids `oneOf`
//     over objects. The trial never tested whether they accept the full
//     schema, so the outline is the safe choice: it says "an object with a
//     `blocks` array of objects that each have a `component`", and the full
//     schema goes in the system prompt as text instead (`instructions({
//     schema: true })`), where it helped the small model.
//
// Any shape takes `{ outline: true }` or `{ outline: false }` to choose the
// other one. The kit's `check` always uses the full schema, whichever the
// model was shown.

import { SHOW_SCHEMA } from "./catalog.js";

export const SHOW_NAME = "show";
export const AWAIT_CHOICE_NAME = "await_choice";

/** What the model reads to decide when to call `show`. */
export const SHOW_DESCRIPTION =
  "Shows your answer to the person as blocks on a canvas drawn in their own theme: a decision with your recommendation, a plan as milestones, a timeline, a table, a chart, a warning. " +
  "Use it whenever the answer is a decision, a plan, a comparison, a sequence of events, a checklist or something to be careful about, instead of writing it as long text. " +
  "For a short plain reply or routine progress, just answer in text. " +
  "Open by naming what was asked, give the answer in one sentence, then say what happens next and who does it; put supporting detail after. " +
  "A `Decision` offers two or three options with exactly one recommended, and each option says what follows if it is chosen. Never add a \"None of these\" option: the canvas adds it, with a note field. " +
  "An answer holds at most one question (one `Decision` or `Confirm`, sections included): to ask two, show the first, wait for the answer, then show the next. " +
  "Call it with `{\"blocks\": [...]}`: each block is an object with a `component` name and its properties, and blocks have no ids. A `Section` holds other blocks in its `children`. " +
  "If the call is refused, the result lists what to fix: call `show` again with the whole corrected answer.";

export const AWAIT_CHOICE_DESCRIPTION =
  "Waits until the person answers a `Decision` or `Confirm` you showed, and returns what they chose: an option, or none of your options, with their note if they wrote one. " +
  "Call it right after a `show` that asked a question, with the surface id `show` gave you. " +
  "If the person has not answered when the time is up, it says so: you can call it again to keep waiting, or carry on.";

/**
 * The short schema: enough for a model to start, with none of the catalog's
 * detail. See the note at the top of the file for who gets it.
 * @type {any}
 */
export const SHOW_OUTLINE = {
  type: "object",
  properties: {
    blocks: {
      type: "array",
      description: "The blocks, top to bottom.",
      items: { type: "object", properties: { component: { type: "string" } }, required: ["component"] },
    },
  },
  required: ["blocks"],
};

/** The input schema of `await_choice`. @type {any} */
export const AWAIT_CHOICE_SCHEMA = {
  type: "object",
  properties: {
    surfaceId: { type: "string", description: "The surface id `show` gave you. Leave it out to mean the latest surface with a question." },
    timeoutSeconds: { type: "number", minimum: 1, maximum: 600, description: "How long to wait for the person. Defaults to 120." },
  },
};

/**
 * The full schema as a tool input. `$schema` and `$id` are dropped: the
 * `$ref`s inside are all `#/$defs/...`, which a tool schema resolves on its
 * own, and a stray `$id` can make a client try to fetch an address.
 * @returns {any}
 */
export function fullInputSchema() {
  const { $schema, $id, ...rest } = SHOW_SCHEMA;
  return structuredClone(rest);
}

/** @param {{ outline?: boolean }} options @param {boolean} outlineByDefault */
const schemaFor = (options, outlineByDefault) => ((options.outline ?? outlineByDefault) ? structuredClone(SHOW_OUTLINE) : fullInputSchema());

/**
 * The `show` tool as an MCP server lists it.
 * @param {{ outline?: boolean }} [options]
 */
export function mcpShowTool(options = {}) {
  return { name: SHOW_NAME, title: "Show on the canvas", description: SHOW_DESCRIPTION, inputSchema: schemaFor(options, false) };
}

/** The `await_choice` tool as an MCP server lists it. */
export function mcpAwaitChoiceTool() {
  return { name: AWAIT_CHOICE_NAME, title: "Wait for the person's choice", description: AWAIT_CHOICE_DESCRIPTION, inputSchema: structuredClone(AWAIT_CHOICE_SCHEMA) };
}

/**
 * The `show` tool as an OpenAI-style function (`tools` in chat completions).
 * @param {{ outline?: boolean }} [options]
 */
export function openaiShowTool(options = {}) {
  return { type: /** @type {const} */ ("function"), function: { name: SHOW_NAME, description: SHOW_DESCRIPTION, parameters: schemaFor(options, true) } };
}

/** The `await_choice` tool as an OpenAI-style function. */
export function openaiAwaitChoiceTool() {
  return { type: /** @type {const} */ ("function"), function: { name: AWAIT_CHOICE_NAME, description: AWAIT_CHOICE_DESCRIPTION, parameters: structuredClone(AWAIT_CHOICE_SCHEMA) } };
}

/**
 * The `show` tool as an Anthropic-style tool (`tools` in the Messages API).
 * @param {{ outline?: boolean }} [options]
 */
export function anthropicShowTool(options = {}) {
  return { name: SHOW_NAME, description: SHOW_DESCRIPTION, input_schema: schemaFor(options, false) };
}

/** The `await_choice` tool as an Anthropic-style tool. */
export function anthropicAwaitChoiceTool() {
  return { name: AWAIT_CHOICE_NAME, description: AWAIT_CHOICE_DESCRIPTION, input_schema: structuredClone(AWAIT_CHOICE_SCHEMA) };
}
