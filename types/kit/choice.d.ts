/**
 * The block an action is about, found in the answer's messages. Where a
 * block was sent twice, the later one counts, as A2UI says.
 * @param {Message[]} messages
 * @param {string} surfaceId
 * @param {string} componentId
 * @returns {Component | undefined}
 */
export function findComponent(messages: Message[], surfaceId: string, componentId: string): Component | undefined;
/**
 * The questions an answer asks: its Decision and Confirm blocks, in order.
 * @param {Message[]} messages
 * @param {string} [surfaceId] Only this surface's blocks; omit for all.
 * @returns {Component[]}
 */
export function questionsIn(messages: Message[], surfaceId?: string): Component[];
/**
 * The agent's next message for a choice.
 * @param {CanvasAction} action The `detail` of a `canvas-action` event.
 * @param {Message[]} messages The answer's messages, as the kit made them.
 * @returns {string}
 * @throws {ChoiceError} If the action names a block or an option the answer does not have.
 */
export function choiceMessage(action: CanvasAction, messages: Message[]): string;
/** @typedef {import("../renderer/types.js").Message} Message */
/** @typedef {import("../renderer/types.js").Component} Component */
/** @typedef {import("../renderer/types.js").ChoiceContext} ChoiceContext */
/**
 * What a `canvas-action` event carries in its `detail`.
 * @typedef {{ name: string, surfaceId: string, sourceComponentId: string, context: ChoiceContext }} CanvasAction
 */
export class ChoiceError extends Error {
    /** @param {string} message */
    constructor(message: string);
}
export type Message = import("../renderer/types.js").Message;
export type Component = import("../renderer/types.js").Component;
export type ChoiceContext = import("../renderer/types.js").ChoiceContext;
/**
 * What a `canvas-action` event carries in its `detail`.
 */
export type CanvasAction = {
    name: string;
    surfaceId: string;
    sourceComponentId: string;
    context: ChoiceContext;
};
