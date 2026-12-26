/**
 * @typedef {{ ok: true, errors: [] } | { ok: false, errors: string[] }} CheckResult
 */
/**
 * @param {unknown} input What the agent sent to `show`.
 * @returns {CheckResult}
 */
export function check(input: unknown): CheckResult;
/**
 * Whether an option's title is only a way out, such as "None of these" or
 * "Something else". The canvas draws that choice itself, so an agent that
 * adds one gives the person two. A title that merely contains such words
 * ("Neither tabs nor spaces, use a formatter") is not caught: the check
 * reads the whole title, after the case and the punctuation are set aside.
 * @param {string} title
 * @returns {boolean}
 */
export function isDeclinePhrase(title: string): boolean;
/** How many errors one check reports; the rest are counted, not listed. */
export const MAX_ERRORS: 12;
export type CheckResult = {
    ok: true;
    errors: [];
} | {
    ok: false;
    errors: string[];
};
