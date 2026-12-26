/** @typedef {import("./types.js").Component} Component */
/** @typedef {import("./surface.js").Surface} Surface */
/**
 * The whole answer, as Markdown.
 * @param {unknown[]} messages A2UI messages, in the order they were sent.
 * @returns {string}
 */
export function toText(messages: unknown[]): string;
/**
 * @param {Store} store
 * @returns {string}
 */
export function storeToText(store: Store): string;
/**
 * @param {Surface} surface
 * @returns {string}
 */
export function surfaceToText(surface: Surface): string;
/**
 * One block as Markdown, with the blocks inside it for a section.
 * @param {Component} c
 * @param {Surface} surface
 * @param {number} depth How many sections it sits in.
 * @param {Set<string>} placed Blocks already written, so none is written twice or loops.
 * @returns {string}
 */
export function blockToText(c: Component, surface: Surface, depth: number, placed: Set<string>): string;
export type Component = import("./types.js").Component;
export type Surface = import("./surface.js").Surface;
import { Store } from "./surface.js";
