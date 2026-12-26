/** @typedef {import("./types.js").ChoiceContext} ChoiceContext */
/**
 * A note as it is kept: text only, trimmed and cut to the limit. Anything
 * that is not a string is no note.
 * @param {unknown} value
 * @returns {string} The note, or "" for none.
 */
export function cleanNote(value: unknown): string;
/**
 * Reads an answer from whatever a host or a page hands over: a plain option
 * id (the original form, still accepted) or the context object.
 * @param {unknown} value
 * @returns {ChoiceContext | null} Null if it is neither shape.
 */
export function readContext(value: unknown): ChoiceContext | null;
/** The longest note kept, in characters. */
export const NOTE_MAX: 1000;
export type ChoiceContext = import("./types.js").ChoiceContext;
