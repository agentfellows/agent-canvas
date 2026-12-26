/**
 * Builds an HTML element. `attrs` are attributes (`class`, `part`, `aria-*`).
 * @param {string} tag
 * @param {Record<string, string | number | boolean | null | undefined>} [attrs]
 * @param {...Child} children
 * @returns {HTMLElement}
 */
export function h(tag: string, attrs?: Record<string, string | number | boolean | null | undefined>, ...children: Child[]): HTMLElement;
/**
 * Builds an SVG element (they need their own namespace).
 * @param {string} tag
 * @param {Record<string, string | number | boolean | null | undefined>} [attrs]
 * @param {...Child} children
 * @returns {SVGElement}
 */
export function s(tag: string, attrs?: Record<string, string | number | boolean | null | undefined>, ...children: Child[]): SVGElement;
/**
 * Text only a screen reader hears, such as the word behind an icon.
 * @param {string} text
 */
export function srOnly(text: string): HTMLElement;
/**
 * Turns a value an agent sent into a string, whatever it is.
 * @param {unknown} value
 * @returns {string}
 */
export function str(value: unknown): string;
/**
 * @param {unknown} value
 * @returns {any[]}
 */
export function list(value: unknown): any[];
export type Child = string | number | Node | null | undefined | false | ChildList;
export type ChildList = Child[];
