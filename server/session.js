// What the MCP server remembers: the surfaces the agent has shown, the
// questions the person has answered, and the agent calls waiting for an
// answer. The tools and the canvas window both work through this one object.

import { readContext } from "../renderer/choice-context.js";
import { answer, choiceMessage, ChoiceError, questionsIn } from "../kit/index.js";

/** @typedef {import("../renderer/types.js").Message} Message */
/** @typedef {import("../kit/choice.js").CanvasAction} CanvasAction */
/** @typedef {import("../renderer/types.js").ChoiceContext} ChoiceContext */

const DEFAULT_WAIT_SECONDS = 120;
const MAX_WAIT_SECONDS = 600;

/**
 * @typedef {object} ShownSurface
 * @property {string} id
 * @property {Message[]} messages
 * @property {string} text
 * @property {Map<string, ChoiceContext>} answers The answer given, by block id.
 * @property {string[]} unreported Choice messages the agent has not been told yet.
 */

/**
 * Something the canvas window should draw or update.
 * @typedef {{ type: "surface", surfaceId: string, messages: Message[] }
 *   | { type: "settled", surfaceId: string, componentId: string, context: ChoiceContext }} WindowEvent
 */

export class Session {
  /** @param {{ windowUrl?: () => string | undefined }} [options] */
  constructor({ windowUrl = () => undefined } = {}) {
    this.windowUrl = windowUrl;
    /** @type {Map<string, ShownSurface>} */
    this.surfaces = new Map();
    /** Failed `show` calls in a row; two in a row means the fallback. */
    this.failures = 0;
    this.addressGiven = false;
    /** @type {Set<(event: WindowEvent) => void>} */
    this.listeners = new Set();
    /** Calls to `await_choice` that are waiting. @type {Set<{ surfaceId: string, wake: () => void }>} */
    this.waiters = new Set();
  }

  /** @param {(event: WindowEvent) => void} listener @returns {() => void} Stops listening. */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** What a canvas window that just opened must be told, to catch up. @returns {WindowEvent[]} */
  history() {
    /** @type {WindowEvent[]} */
    const events = [];
    for (const s of this.surfaces.values()) {
      events.push({ type: "surface", surfaceId: s.id, messages: s.messages });
      for (const [componentId, context] of s.answers) events.push({ type: "settled", surfaceId: s.id, componentId, context });
    }
    return events;
  }

  /** @param {WindowEvent} event */
  #emit(event) {
    for (const listener of this.listeners) listener(event);
  }

  /**
   * The `show` tool.
   * @param {unknown} input
   * @returns {{ text: string, isError?: boolean }}
   */
  show(input) {
    const surfaceId = `canvas-${this.surfaces.size + 1}`;
    const result = answer(input, { attempt: this.failures + 1, surfaceId });

    if (result.kind === "repair") {
      this.failures += 1;
      return { text: result.message, isError: true };
    }
    this.failures = 0;
    this.surfaces.set(surfaceId, { id: surfaceId, messages: result.messages, text: result.text, answers: new Map(), unreported: [] });
    this.#emit({ type: "surface", surfaceId, messages: result.messages });

    const lines = [];
    if (result.kind === "fallback") {
      lines.push(
        `The canvas could not use this answer, a second time in a row, so your words were shown to the person as plain text instead (surface ${surfaceId}). Do not call show again for it.`,
        `The problems were:\n${result.errors.map((e) => `- ${e}`).join("\n")}`,
      );
    } else {
      lines.push(`Shown to the person on the canvas as ${surfaceId}.`);
    }
    const address = this.windowUrl();
    if (address && !this.addressGiven) {
      this.addressGiven = true;
      lines.push(`The canvas window is open at ${address} (tell the person to open it if they have not).`);
    }
    if (result.kind === "ok" && questionsIn(result.messages).length > 0) {
      lines.push(`It asks the person a question. Call await_choice with surfaceId "${surfaceId}" to receive their answer.`);
    }
    if (result.kind === "ok") for (const note of result.notes) lines.push(`Note: ${note}`);
    lines.push(`What the person sees, as text:\n\n${result.text}`);
    return { text: lines.join("\n\n") };
  }

  /**
   * The `await_choice` tool: waits for the person to answer a question on a
   * surface, and gives the agent the kit's message for it.
   * @param {{ surfaceId?: unknown, timeoutSeconds?: unknown }} args
   * @param {AbortSignal} [signal] Aborts the wait, as when the client cancels the call.
   * @returns {Promise<{ text: string, isError?: boolean }>}
   */
  async awaitChoice(args, signal) {
    const surface = this.#surfaceToWaitOn(args.surfaceId);
    if (typeof surface === "string") return { text: surface, isError: true };

    const asked = questionsIn(surface.messages, surface.id).length;
    if (asked === 0) return { text: `The surface ${surface.id} asks no question: it has no Decision or Confirm, so there is nothing to wait for.`, isError: true };

    const seconds = typeof args.timeoutSeconds === "number" && args.timeoutSeconds > 0 ? Math.min(args.timeoutSeconds, MAX_WAIT_SECONDS) : DEFAULT_WAIT_SECONDS;
    const deadline = Date.now() + seconds * 1000;

    for (;;) {
      const message = surface.unreported.shift();
      if (message !== undefined) return { text: message };
      if (surface.answers.size >= asked) return { text: `Every question on ${surface.id} has already been answered, and you have been told each answer.` };
      if (signal?.aborted) return { text: "The wait was cancelled.", isError: true };
      const left = deadline - Date.now();
      if (left <= 0) {
        return {
          text: `No choice yet: the person has not answered on ${surface.id} within ${seconds} seconds. The question is still on their canvas. Call await_choice again to keep waiting, or carry on and say you will continue when they answer.`,
        };
      }
      await this.#waitForChange(surface.id, left, signal);
    }
  }

  /**
   * The surface a call to `await_choice` means: the one named, or the latest
   * one that still has an unanswered question. A string means an error text.
   * @param {unknown} id
   * @returns {ShownSurface | string}
   */
  #surfaceToWaitOn(id) {
    if (typeof id === "string" && id !== "") {
      const surface = this.surfaces.get(id);
      return surface ?? `There is no surface ${JSON.stringify(id)}. ${this.surfaces.size === 0 ? "Nothing has been shown yet: call show first." : `The surfaces so far: ${[...this.surfaces.keys()].join(", ")}.`}`;
    }
    const open = [...this.surfaces.values()].reverse().find((s) => questionsIn(s.messages, s.id).length > s.answers.size || s.unreported.length > 0);
    return open ?? "No surface has an unanswered question. Show a Decision or Confirm first.";
  }

  /**
   * Resolves when something changes on the surface, after `ms` at the most,
   * or when the signal aborts.
   * @param {string} surfaceId @param {number} ms @param {AbortSignal} [signal]
   * @returns {Promise<void>}
   */
  #waitForChange(surfaceId, ms, signal) {
    return new Promise((resolve) => {
      const waiter = { surfaceId, wake: () => done() };
      const timer = setTimeout(() => done(), ms);
      const done = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", done);
        this.waiters.delete(waiter);
        resolve();
      };
      signal?.addEventListener("abort", done);
      this.waiters.add(waiter);
    });
  }

  /**
   * The person's choice, from the canvas window.
   * @param {CanvasAction} action What the canvas's `canvas-action` event carried.
   * @returns {string} The message the agent will receive.
   * @throws {ChoiceError} If the choice does not fit what was shown, or was already made.
   */
  submitChoice(action) {
    const surface = this.surfaces.get(action?.surfaceId);
    if (!surface) throw new ChoiceError(`There is no surface ${JSON.stringify(action?.surfaceId)}.`, "unknown_surface");
    // This also checks the block and the option, and throws if they are wrong.
    const message = choiceMessage(action, surface.messages);
    const blockId = action.sourceComponentId;
    if (surface.answers.has(blockId)) throw new ChoiceError(`The question "${blockId}" on ${surface.id} was already answered.`, "already_answered");

    // choiceMessage has just accepted the context, so it reads.
    const context = /** @type {ChoiceContext} */ (readContext(action.context));
    surface.answers.set(blockId, context);
    surface.unreported.push(message);
    this.#emit({ type: "settled", surfaceId: surface.id, componentId: blockId, context });
    for (const waiter of [...this.waiters]) if (waiter.surfaceId === surface.id) waiter.wake();
    return message;
  }

  /** Lets every waiting call go, as when the client has gone. */
  close() {
    for (const waiter of [...this.waiters]) waiter.wake();
    this.listeners.clear();
  }
}
