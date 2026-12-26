/**
 * An unknown tone from an agent counts as no tone.
 * @param {unknown} tone
 * @returns {"neutral" | "info" | "success" | "warning" | "danger"}
 */
export function toneOf(tone: unknown): "neutral" | "info" | "success" | "warning" | "danger";
/**
 * @param {unknown} status
 * @returns {"todo" | "doing" | "done" | "blocked"}
 */
export function statusOf(status: unknown): "todo" | "doing" | "done" | "blocked";
/**
 * The icon for a tone, plus the tone's word for a screen reader, so the
 * meaning does not depend on colour or on seeing the icon.
 * @param {string} tone
 * @param {number} [size]
 */
export function toneMark(tone: string, size?: number): (HTMLElement | SVGElement)[];
/**
 * A small pill with an icon and the status in words.
 * @param {string} status
 */
export function statusPill(status: string): HTMLElement;
