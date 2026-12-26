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
// An id or block the answer does not have is an error, never a guess.

/** @typedef {import("../renderer/types.js").Message} Message */
/** @typedef {import("../renderer/types.js").Component} Component */

/**
 * What a `canvas-action` event carries in its `detail`.
 * @typedef {{ name: string, surfaceId: string, sourceComponentId: string, context: { choice: string } }} CanvasAction
 */

export class ChoiceError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = "ChoiceError";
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
  const choice = action?.context?.choice;
  if (typeof action?.name !== "string" || typeof action?.surfaceId !== "string" || typeof action?.sourceComponentId !== "string" || typeof choice !== "string") {
    throw new ChoiceError("The action needs a name, a surfaceId, a sourceComponentId and a context.choice, all text.");
  }
  const block = findComponent(messages, action.surfaceId, action.sourceComponentId);
  if (!block) {
    throw new ChoiceError(`There is no block "${action.sourceComponentId}" on the surface "${action.surfaceId}".`);
  }

  const wanted = action.name === "decide" ? "Decision" : action.name === "confirm" ? "Confirm" : undefined;
  if (!wanted) throw new ChoiceError(`The action "${action.name}" is not one the canvas raises. They are "decide" and "confirm".`);
  if (block.component !== wanted) {
    throw new ChoiceError(`The action "${action.name}" is for a ${wanted}, but "${block.id}" is a ${block.component}.`);
  }

  /** @type {{ id: string, title: string }[]} */
  const options =
    block.component === "Decision"
      ? block.options.map((/** @type {any} */ o) => ({ id: o.id, title: o.title }))
      : [{ id: "proceed", title: CONFIRM_TITLES.proceed }, { id: "stop", title: CONFIRM_TITLES.stop }];
  const picked = options.find((o) => o.id === choice);
  if (!picked) {
    throw new ChoiceError(`"${choice}" is not an option of "${block.id}". The options are: ${options.map((o) => `"${o.id}"`).join(", ")}.`);
  }

  const recommended = options.find((o) => o.id === block.recommended);
  const note = picked.id === block.recommended ? "your recommendation" : `you recommended ${recommended ? recommended.title : block.recommended}`;
  const question = String(block.question).trim();
  const asked = /[.?!]$/.test(question) ? question : `${question}.`;
  return `You asked: ${asked} The person chose: ${picked.title} [${picked.id}] (${note}).`;
}
