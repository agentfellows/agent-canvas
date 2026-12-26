/**
 * A nested block, as `show` takes it. A Section holds blocks in `children`.
 * @typedef {{ component: string, [property: string]: any }} NestedBlock
 */
/**
 * The flat list of components for a nested answer.
 *
 * One block becomes `root` itself. Several are put under a `Section` with an
 * empty title, which draws no heading, because A2UI starts from one root.
 * @param {{ blocks: NestedBlock[] }} show
 * @returns {Component[]}
 */
export function flattenComponents(show: {
    blocks: NestedBlock[];
}): Component[];
/**
 * The A2UI messages for a nested answer: create the surface, then send its
 * components.
 * @param {{ blocks: NestedBlock[] }} show
 * @param {{ surfaceId?: string, catalogId?: string }} [options]
 * @returns {Message[]}
 */
export function flatten(show: {
    blocks: NestedBlock[];
}, { surfaceId, catalogId }?: {
    surfaceId?: string;
    catalogId?: string;
}): Message[];
/** @typedef {import("../renderer/types.js").Component} Component */
/** @typedef {import("../renderer/types.js").Message} Message */
/** The catalog's address; `test/flatten.test.js` checks it matches catalog/results.json. */
export const CATALOG_ID: "https://agentfellows.dev/canvas/catalogs/results/v2/catalog.json";
/** The A2UI version the messages are written in. */
export const A2UI_VERSION: "v1.0";
/**
 * A nested block, as `show` takes it. A Section holds blocks in `children`.
 */
export type NestedBlock = {
    component: string;
    [property: string]: any;
};
export type Component = import("../renderer/types.js").Component;
export type Message = import("../renderer/types.js").Message;
