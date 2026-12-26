/**
 * @typedef {{ kind: "ok", messages: Message[], text: string, notes: string[] }
 *   | { kind: "repair", errors: string[], message: string }
 *   | { kind: "fallback", messages: Message[], text: string, errors: string[] }} Answer
 */
/**
 * @param {unknown} raw What the agent sent to `show`.
 * @param {{ attempt?: number, surfaceId?: string }} [options]
 * @returns {Answer}
 */
export function answer(raw: unknown, { attempt, surfaceId }?: {
    attempt?: number;
    surfaceId?: string;
}): Answer;
/**
 * What goes back to the agent as the tool's result after a failed check.
 * @param {string[]} errors
 */
export function repairMessage(errors: string[]): string;
/**
 * The readable words of a broken answer, as Markdown for one Text block:
 * every string that is meant to be read, in order, a paragraph for each
 * block. Never empty, and always short enough for a Text block.
 * @param {unknown} input
 * @returns {string}
 */
export function salvage(input: unknown): string;
/** @typedef {import("../renderer/types.js").Message} Message */
/** Shown when nothing at all can be read from a broken answer. */
export const EMPTY_FALLBACK: "The agent tried to show an answer on the canvas, but it could not be read.";
export type Answer = {
    kind: "ok";
    messages: Message[];
    text: string;
    notes: string[];
} | {
    kind: "repair";
    errors: string[];
    message: string;
} | {
    kind: "fallback";
    messages: Message[];
    text: string;
    errors: string[];
};
export type Message = import("../renderer/types.js").Message;
