// Decides what a React host's list of messages means for the canvas: send the
// new ones, or start again. Kept apart from the component so it can be tested
// without React.

/** @typedef {import("../renderer/types.js").Message} Message */

/**
 * @param {Message[]} fed The messages the canvas has been given so far.
 * @param {Message[]} next The list the host holds now.
 * @returns {{ reset: boolean, add: Message[] }} Whether to clear the canvas first, and what to send it.
 */
export function planFeed(fed, next) {
  // A list that only grew (the usual case: an answer streaming in) sends just the tail.
  const grew = next.length >= fed.length && fed.every((message, i) => same(message, next[i]));
  return grew ? { reset: false, add: next.slice(fed.length) } : { reset: true, add: next };
}

/**
 * Hosts often rebuild their messages on every render, so the same message
 * may be a new object; compare by content when the objects differ.
 * @param {Message} a
 * @param {Message} b
 */
function same(a, b) {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
