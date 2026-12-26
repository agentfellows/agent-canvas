// Turns a person's choice into the agent's next message (RFC 0001, section
// 5). The renderer raises a `canvas-action` event carrying the block's id
// and the option's id; the kit looks both up in the answer's messages, so
// the agent is told the question and the option's title, not just an id.
//
//   "You asked: Which database should we use? The person chose: Postgres
//    [pg] (your recommendation)."
//   "You asked: Which database should we use? The person chose: SQLite
//    [sqlite] (you recommended Postgres)."
//
// A person may also choose none of the options (a way out the canvas adds to
// every Decision), and may add a short note (RFC 0001, section 8). The note
// is their own words, so it is quoted and labelled, and never run together
// with the kit's own sentence:
//
//   "... The person chose: SQLite [sqlite] (your recommendation). Their note:
//    "Only if we can export to Postgres later.""
//   "... The person chose none of your options. Their note: "I want both.""
//   "... The person chose none of your options. They gave no reason."
//
// An id or block the answer does not have is an error, never a guess.

import { readContext } from "../renderer/choice-context.js";

/** @typedef {import("../renderer/types.js").Message} Message */
/** @typedef {import("../renderer/types.js").Component} Component */
/** @typedef {import("../renderer/types.js").ChoiceContext} ChoiceContext */

/**
 * What a `canvas-action` event carries in its `detail`.
 * @typedef {{ name: string, surfaceId: string, sourceComponentId: string, context: ChoiceContext }} CanvasAction
 */

/**
 * Why a choice was refused. The codes are stable (catalog/CONFORMANCE.md);
 * the message is for a person or a model and may be reworded. The last two
 * are raised by the MCP server, which keeps the surfaces; `choiceMessage`
 * itself raises the first six, which are the ones in the conformance file.
 * @typedef {"bad_action" | "unknown_block" | "unknown_action" | "wrong_block_kind" | "decline_not_offered" | "unknown_option" | "unknown_surface" | "already_answered"} ChoiceErrorCode
 */

export class ChoiceError extends Error {
  /** @param {string} message @param {ChoiceErrorCode} code */
  constructor(message, code) {
    super(message);
    this.name = "ChoiceError";
    this.code = code;
  }
}

/** The two options of a Confirm, with the titles the person sees. */
const CONFIRM_TITLES = { proceed: "Go ahead", stop: "Stop" };

/**
 * The block an action is about, found in the answer's messages. Where a
 * block was sent twice, the later one counts, as A2UI says.
 * @param {Message[]} messages
 * @param {string} surfaceId
 * @param {string} componentId
 * @returns {Component | undefined}
 */
export function findComponent(messages, surfaceId, componentId) {
  /** @type {Component | undefined} */
  let found;
  for (const m of messages) {
    if (m.updateComponents?.surfaceId !== surfaceId) continue;
    for (const c of m.updateComponents.components) if (c.id === componentId) found = c;
  }
  return found;
}

/**
 * The questions an answer asks: its Decision and Confirm blocks, in order.
 * @param {Message[]} messages
 * @param {string} [surfaceId] Only this surface's blocks; omit for all.
 * @returns {Component[]}
 */
export function questionsIn(messages, surfaceId) {
  /** @type {Map<string, Component>} */
  const byId = new Map();
  for (const m of messages) {
    if (!m.updateComponents || (surfaceId !== undefined && m.updateComponents.surfaceId !== surfaceId)) continue;
    for (const c of m.updateComponents.components) byId.set(`${m.updateComponents.surfaceId}/${c.id}`, c);
  }
  return [...byId.values()].filter((c) => c.component === "Decision" || c.component === "Confirm");
}

/**
 * The agent's next message for a choice.
 * @param {CanvasAction} action The `detail` of a `canvas-action` event.
 * @param {Message[]} messages The answer's messages, as the kit made them.
 * @returns {string}
 * @throws {ChoiceError} If the action names a block or an option the answer does not have.
 */
export function choiceMessage(action, messages) {
  const answer = readContext(action?.context);
  if (typeof action?.name !== "string" || typeof action?.surfaceId !== "string" || typeof action?.sourceComponentId !== "string" || answer === null) {
    throw new ChoiceError(
      'The action needs a name, a surfaceId and a sourceComponentId, all text, and a context: either { "choice": "<an option id>" } or, for "None of these", { "choice": null, "declined": true }, each with an optional "note".',
      "bad_action",
    );
  }
  const choice = answer.choice;
  const block = findComponent(messages, action.surfaceId, action.sourceComponentId);
  if (!block) {
    throw new ChoiceError(`There is no block "${action.sourceComponentId}" on the surface "${action.surfaceId}".`, "unknown_block");
  }

  const wanted = action.name === "decide" ? "Decision" : action.name === "confirm" ? "Confirm" : undefined;
  if (!wanted) throw new ChoiceError(`The action "${action.name}" is not one the canvas raises. They are "decide" and "confirm".`, "unknown_action");
  if (block.component !== wanted) {
    throw new ChoiceError(`The action "${action.name}" is for a ${wanted}, but "${block.id}" is a ${block.component}.`, "wrong_block_kind");
  }

  /** @type {{ id: string, title: string }[]} */
  const options =
    block.component === "Decision"
      ? block.options.map((/** @type {any} */ o) => ({ id: o.id, title: o.title }))
      : [{ id: "proceed", title: CONFIRM_TITLES.proceed }, { id: "stop", title: CONFIRM_TITLES.stop }];
  const question = String(block.question).trim();
  const asked = /[.?!]$/.test(question) ? question : `${question}.`;

  // The note is quoted with JSON's rules, so a quote mark or a line break in
  // it cannot end the quotation early and pass for the kit's own words.
  const said = (/** @type {string | undefined} */ note) => (note === undefined ? "" : ` Their note: ${JSON.stringify(note)}`);

  if (choice === null) {
    if (block.component !== "Decision") throw new ChoiceError(`"None of these" is only offered by a Decision, and "${block.id}" is a ${block.component}. Its options are "proceed" and "stop".`, "decline_not_offered");
    return `You asked: ${asked} The person chose none of your options.${answer.note === undefined ? " They gave no reason." : said(answer.note)}`;
  }

  const picked = options.find((o) => o.id === choice);
  if (!picked) {
    throw new ChoiceError(`"${choice}" is not an option of "${block.id}". The options are: ${options.map((o) => `"${o.id}"`).join(", ")}.`, "unknown_option");
  }

  const recommended = options.find((o) => o.id === block.recommended);
  const advice = picked.id === block.recommended ? "your recommendation" : `you recommended ${recommended ? recommended.title : block.recommended}`;
  return `You asked: ${asked} The person chose: ${picked.title} [${picked.id}] (${advice}).${said(answer.note)}`;
}
