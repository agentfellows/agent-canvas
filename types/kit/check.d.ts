/**
 * @typedef {{ ok: true, errors: [] } | { ok: false, errors: string[] }} CheckResult
 */
/**
 * @param {unknown} input What the agent sent to `show`.
 * @returns {CheckResult}
 */
export function check(input: unknown): CheckResult;
/** How many errors one check reports; the rest are counted, not listed. */
export const MAX_ERRORS: 12;
export type CheckResult = {
    ok: true;
    errors: [];
} | {
    ok: false;
    errors: string[];
};
