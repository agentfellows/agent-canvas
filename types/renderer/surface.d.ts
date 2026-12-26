/**
 * The ids of the blocks inside a block, in order. Only `Section` holds
 * others (RFC 0001, section 2).
 * @param {Component} component
 * @returns {string[]}
 */
export function childIds(component: Component): string[];
/** @typedef {import("./types.js").Component} Component */
/** @typedef {import("./types.js").Message} Message */
export class Surface {
    /** @param {string} id @param {string} [catalogId] */
    constructor(id: string, catalogId?: string);
    id: string;
    catalogId: string | undefined;
    /** The flat component map, by identifier. @type {Map<string, Component>} */
    components: Map<string, Component>;
    /**
     * Where drawing starts. A2UI's rule: the component whose id is `root`.
     * @returns {Component | undefined}
     */
    get root(): Component | undefined;
}
export class Store {
    /** In the order they were created. @type {Map<string, Surface>} */
    surfaces: Map<string, Surface>;
    /**
     * Applies one A2UI message.
     * @param {unknown} message
     * @returns {{ surfaceId: string, kind: "create" | "update" | "delete", ids: string[] } | null}
     *   What changed, or null for a message the canvas ignores. Messages of
     *   A2UI that this catalog has no use for, such as data model updates,
     *   are ignored without complaint.
     */
    apply(message: unknown): {
        surfaceId: string;
        kind: "create" | "update" | "delete";
        ids: string[];
    } | null;
    #private;
}
export type Component = import("./types.js").Component;
export type Message = import("./types.js").Message;
