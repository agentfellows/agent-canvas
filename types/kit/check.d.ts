/**
 * One problem found in an answer. `path` and `code` are stable: another
 * implementation of the check must report the same ones (catalog/CONFORMANCE.md).
 * `message` is written for a model and may change from one release to the next.
 * @typedef {{ path: string, code: string, message: string }} Problem
 */
/**
 * `errors` is what a model is told: the messages, at most MAX_ERRORS of them.
 * `problems` is every problem found, once for each path and code.
 * @typedef {{ ok: true, errors: [], problems: [] } | { ok: false, errors: string[], problems: Problem[] }} CheckResult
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
/**
 * One problem found in an answer. `path` and `code` are stable: another
 * implementation of the check must report the same ones (catalog/CONFORMANCE.md).
 * `message` is written for a model and may change from one release to the next.
 */
export type Problem = {
    path: string;
    code: string;
    message: string;
};
/**
 * `errors` is what a model is told: the messages, at most MAX_ERRORS of them.
 * `problems` is every problem found, once for each path and code.
 */
export type CheckResult = {
    ok: true;
    errors: [];
    problems: [];
} | {
    ok: false;
    errors: string[];
    problems: Problem[];
};
