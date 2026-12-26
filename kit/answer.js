// The three layers of RFC 0001, section 4, in one call: check the answer,
// ask for one repair, and failing that show the agent's words as text.
//
//   const result = answer(input, { attempt });
//   result.kind === "ok"        draw result.messages; give result.text to the agent
//   result.kind === "repair"    send result.message back as the tool's result, once
//   result.kind === "fallback"  draw result.messages (one Text block); never empty
//
// `attempt` counts the agent's tries at this answer: 1 for the first call,
// 2 for the call that follows a repair. The kit does not keep that count
// itself, so a host decides what "the same answer" means.

import { toText } from "../renderer/text.js";
import { check } from "./check.js";
import { flatten } from "./flatten.js";
import { LIMITS } from "./catalog.js";

/** @typedef {import("../renderer/types.js").Message} Message */

/** Shown when nothing at all can be read from a broken answer. */
export const EMPTY_FALLBACK = "The agent tried to show an answer on the canvas, but it could not be read.";

/**
 * @typedef {{ kind: "ok", messages: Message[], text: string }
 *   | { kind: "repair", errors: string[], message: string }
 *   | { kind: "fallback", messages: Message[], text: string, errors: string[] }} Answer
 */

/**
 * @param {unknown} input What the agent sent to `show`.
 * @param {{ attempt?: number, surfaceId?: string }} [options]
 * @returns {Answer}
 */
export function answer(input, { attempt = 1, surfaceId = "answer" } = {}) {
  const result = check(input);
  if (result.ok) {
    const messages = flatten(/** @type {{ blocks: any[] }} */ (input), { surfaceId });
    return { kind: "ok", messages, text: toText(messages) };
  }
  if (attempt < 2) return { kind: "repair", errors: result.errors, message: repairMessage(result.errors) };

  const messages = flatten({ blocks: [{ component: "Text", text: salvage(input) }] }, { surfaceId });
  return { kind: "fallback", messages, text: toText(messages), errors: result.errors };
}

/**
 * What goes back to the agent as the tool's result after a failed check.
 * @param {string[]} errors
 */
export function repairMessage(errors) {
  return `The canvas refused this call, so nothing was shown. Fix every problem below and call show again with the complete corrected answer.\n${errors.map((e) => `- ${e}`).join("\n")}`;
}

/** Keys whose strings are labels for the renderer, not words for a person. */
const NOT_WORDS = new Set(["component", "tone", "status", "kind", "align", "format", "key", "id", "recommended"]);

/**
 * The readable words of a broken answer, as Markdown for one Text block:
 * every string that is meant to be read, in order, a paragraph for each
 * block. Never empty, and always short enough for a Text block.
 * @param {unknown} input
 * @returns {string}
 */
export function salvage(input) {
  /** @type {string[]} */
  const paragraphs = [];

  /** @param {unknown} value @param {string[]} into */
  const gather = (value, into) => {
    if (typeof value === "string") {
      if (value.trim() !== "") into.push(value.trim());
    } else if (typeof value === "number") {
      into.push(String(value));
    } else if (Array.isArray(value)) {
      for (const item of value) gather(item, into);
    } else if (value !== null && typeof value === "object") {
      for (const [key, inner] of Object.entries(value)) if (!NOT_WORDS.has(key)) gather(inner, into);
    }
  };

  const blocks = /** @type {any} */ (input)?.blocks;
  if (Array.isArray(blocks)) {
    for (const block of blocks) {
      /** @type {string[]} */
      const words = [];
      gather(block, words);
      if (words.length > 0) paragraphs.push(sentences(words));
    }
  } else {
    // Not even the outer shape: take whatever strings there are.
    /** @type {string[]} */
    const words = [];
    gather(input, words);
    if (words.length > 0) paragraphs.push(sentences(words));
  }

  const text = paragraphs.join("\n\n").trim();
  if (text === "") return EMPTY_FALLBACK;
  // A Text block holds at most LIMITS.string characters.
  return text.length > LIMITS.string ? `${text.slice(0, LIMITS.string - 1)}…` : text;
}

/**
 * Strings run together as sentences: each one ends with a stop if it has no
 * punctuation of its own.
 * @param {string[]} words
 */
function sentences(words) {
  return words.map((w) => (/[.?!:;]$/.test(w) ? w : `${w}.`)).join(" ");
}
