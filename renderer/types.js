// Shared type names, written as JSDoc so TypeScript can check the plain
// JavaScript. This file has no code.

/**
 * One block as A2UI's flat list holds it: an identifier, the block's name
 * in `component`, and its own properties.
 * @typedef {{ id: string, component: string, [property: string]: any }} Component
 */

/**
 * One A2UI message. Only the three the canvas acts on are named here.
 * @typedef {{ version?: string,
 *   createSurface?: { surfaceId: string, catalogId?: string },
 *   updateComponents?: { surfaceId: string, components: Component[] },
 *   deleteSurface?: { surfaceId: string },
 *   [other: string]: any }} Message
 */

/**
 * What a block's draw function is given.
 * @typedef {object} BlockContext
 * @property {string} surfaceId
 * @property {string} id The block's identifier.
 * @property {number} depth How many sections it sits inside.
 * @property {string | undefined} settled The choice already made, if any.
 * @property {(choice: string) => void} choose Tells the canvas the person chose.
 */

/**
 * What a block's draw function gives back: its element, and for a block
 * that holds others, the element their slots go into.
 * @typedef {{ el: HTMLElement, into?: HTMLElement }} Built
 */

/**
 * @typedef {(component: Component, ctx: BlockContext) => Built} BlockRenderer
 */

export {};
