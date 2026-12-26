/** @typedef {import("../renderer/types.js").Message} Message */
/**
 * @param {Message[]} fed The messages the canvas has been given so far.
 * @param {Message[]} next The list the host holds now.
 * @returns {{ reset: boolean, add: Message[] }} Whether to clear the canvas first, and what to send it.
 */
export function planFeed(fed: Message[], next: Message[]): {
    reset: boolean;
    add: Message[];
};
export type Message = import("../renderer/types.js").Message;
