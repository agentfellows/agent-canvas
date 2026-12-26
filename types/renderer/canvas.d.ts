export class AgentCanvas extends HTMLElement {
    static observedAttributes: string[];
    set theme(value: "dark" | "light" | "follow-page");
    /** `dark` (the default, the look of agentfellows.dev), `light` or `follow-page`. */
    get theme(): "dark" | "light" | "follow-page";
    /**
     * Takes one A2UI message. `createSurface`, `updateComponents` and
     * `deleteSurface` act; any other message is ignored without complaint.
     * @param {unknown} message
     * @returns {boolean} Whether the message changed anything.
     */
    receive(message: unknown): boolean;
    /**
     * Clears everything: every surface, every remembered choice. For a host
     * that starts a new answer in the same element, or that replays one from
     * the beginning. No event is raised.
     */
    reset(): void;
    /**
     * Shows a choice made earlier, such as one the host remembered. The block
     * becomes read-only. No event is raised.
     * @param {string} componentId
     * @param {string | ChoiceContext} choice What was answered: an option's `id` for a
     *   Decision, `proceed` or `stop` for a Confirm, or the whole answer with its
     *   note, as the `canvas-action` event carried it (`{ choice: null, declined: true }`
     *   for "None of these").
     * @param {string} [surfaceId] Which surface; omit it to mean any.
     * @returns {boolean} False if the answer is not one the block offers.
     */
    settle(componentId: string, choice: string | ChoiceContext, surfaceId?: string): boolean;
    /**
     * The answer as Markdown (the text form), as it stands now.
     * @returns {string}
     */
    toText(): string;
    /**
     * What a block should show as already chosen.
     * @param {string} surfaceId
     * @param {string} id
     * @returns {ChoiceContext | undefined}
     */
    settledFor(surfaceId: string, id: string): ChoiceContext | undefined;
    /**
     * Called by a block when the person chooses; not for a host (use `settle`).
     * Settles the block, raises the event, moves focus on.
     * @internal
     * @param {Surface} surface
     * @param {Component} component
     * @param {ChoiceContext} answer
     */
    choose(surface: Surface, component: Component, answer: ChoiceContext): void;
    #private;
}
export type Component = import("./types.js").Component;
export type ChoiceContext = import("./types.js").ChoiceContext;
export type Slot = {
    /**
     * The wrapper the block lives in.
     */
    el: HTMLElement;
    /**
     * What the block was last drawn from; null before the first draw.
     */
    sig: string | null;
    /**
     * Where a section's own blocks go.
     */
    into: HTMLElement | null;
    /**
     * True while it shows the "not sent yet" placeholder.
     */
    pending: boolean;
};
import { Surface } from "./surface.js";
