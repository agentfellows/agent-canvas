/**
 * @param {number} value
 * @returns {string}
 */
export function formatNumber(value: number): string;
/**
 * Shows a table cell as its column's `format` asks. Text stays as written.
 * @param {unknown} value
 * @param {string} [format] One of text, number, currency, percent, date.
 * @returns {string}
 */
export function formatCell(value: unknown, format?: string): string;
/**
 * The tone words a screen reader hears, and the text form prints.
 * @type {Record<string, string>}
 */
export const TONE_WORDS: Record<string, string>;
/**
 * @type {Record<string, string>}
 */
export const STATUS_WORDS: Record<string, string>;
