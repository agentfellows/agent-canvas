/// <reference path="./jsx.d.ts" />
// The canvas in a React app: a thin layer over the <agent-canvas> element,
// which does all the drawing. It has no JSX and needs no build step; JSX is
// only a way of writing `createElement` calls.
//
//   import { AgentCanvas } from "@agentfellows/canvas/react";
//   <AgentCanvas messages={messages} theme="follow-page" onChoice={(d) => send(d)} />
//
// Importing this file is safe on a server (Next.js, say): the renderer only
// defines the element when a browser's `customElements` exists, so on the
// server the component renders the bare tag, and the browser draws into it.

import { createElement, forwardRef, useCallback, useEffect, useMemo, useRef } from "react";
import { flatten } from "../kit/flatten.js";
import "../renderer/canvas.js"; // defines <agent-canvas> in a browser; does nothing on a server
import { planFeed } from "./feed.js";

/** @typedef {import("../renderer/canvas.js").AgentCanvas} AgentCanvasElement */
/** @typedef {import("../renderer/types.js").Message} Message */
/** @typedef {import("../renderer/types.js").ShowAnswer} ShowAnswer */
/** @typedef {import("../renderer/types.js").Theme} Theme */
/** @typedef {import("../renderer/types.js").CanvasActionDetail} CanvasActionDetail */
/** @typedef {import("../renderer/types.js").ChoiceContext} ChoiceContext */

/**
 * @typedef {object} AgentCanvasProps
 * @property {Message[]} [messages] A2UI messages. Give the list as it stands:
 *   when it only grows, the new messages are sent; when it is replaced by
 *   something else or gets shorter, the canvas is cleared and drawn again.
 * @property {ShowAnswer} [answer] An answer in the nested form the `show` tool
 *   takes, flattened with the kit's `flatten`. Ignored when `messages` is given.
 * @property {Theme} [theme] `dark` (the default), `light` or `follow-page`.
 * @property {(detail: CanvasActionDetail) => void} [onChoice] Called when the
 *   person answers a Decision or Confirm. `detail.context` is
 *   `{ choice, note? }`, or `{ choice: null, declined: true, note? }` for "None of these".
 * @property {Record<string, string | ChoiceContext>} [settled] Answers given earlier, by block
 *   id, shown as already answered: a plain option id, or the `context` of an earlier
 *   `onChoice` (which keeps a decline and a note). It only adds answers; to clear them, replace `messages`.
 * @property {string} [className]
 * @property {import("react").CSSProperties} [style]
 */

/**
 * The canvas as a React component. Its size comes from its container.
 * @type {import("react").ForwardRefExoticComponent<AgentCanvasProps & import("react").RefAttributes<AgentCanvasElement>>}
 */
export const AgentCanvas = forwardRef(function AgentCanvas({ messages, answer, theme, onChoice, settled, className, style }, forwardedRef) {
  /** @type {import("react").MutableRefObject<AgentCanvasElement | null>} */
  const element = useRef(null);
  /** What the element has been sent, to work out what is new. @type {import("react").MutableRefObject<Message[]>} */
  const fed = useRef([]);
  const onChoiceRef = useRef(onChoice);
  onChoiceRef.current = onChoice;

  // An inline `answer={{ ... }}` is a new object on every render; its text is not.
  const answerKey = answer ? JSON.stringify(answer) : "";
  const fromAnswer = useMemo(() => (answerKey === "" ? [] : flatten(JSON.parse(answerKey))), [answerKey]);
  const list = messages ?? fromAnswer;

  // Hand the element to both our own ref and the host's.
  const setElement = useCallback(
    /** @param {AgentCanvasElement | null} node */
    (node) => {
      element.current = node;
      if (typeof forwardedRef === "function") forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    },
    [forwardedRef],
  );

  // Send what is new, or start again; then show the remembered choices.
  const settledKey = JSON.stringify(settled ?? {});
  useEffect(() => {
    const canvas = element.current;
    if (!canvas || typeof canvas.receive !== "function") return;
    const { reset, add } = planFeed(fed.current, list);
    if (reset) canvas.reset();
    for (const message of add) canvas.receive(message);
    fed.current = list;
    for (const [id, choice] of Object.entries(JSON.parse(settledKey))) canvas.settle(id, choice);
  }, [list, settledKey]);

  useEffect(() => {
    const canvas = element.current;
    if (!canvas) return undefined;
    const listener = (/** @type {Event} */ event) => onChoiceRef.current?.(/** @type {CustomEvent<CanvasActionDetail>} */ (event).detail);
    canvas.addEventListener("canvas-action", listener);
    return () => canvas.removeEventListener("canvas-action", listener);
  }, []);

  // `class`, not `className`: React 18 passes props to a custom element as attributes.
  return createElement("agent-canvas", { ref: setElement, theme, class: className, style });
});

/**
 * For a host that streams, and would rather push messages than hold a list:
 * give `ref` to the component, then call `receive` as messages arrive.
 *
 *   const canvas = useAgentCanvas();
 *   <AgentCanvas ref={canvas.ref} />
 *   canvas.receive(message);
 *
 * Calls made before the component has mounted do nothing and return false.
 * @returns {{ ref: import("react").RefObject<AgentCanvasElement>, receive: (message: Message) => boolean, reset: () => void, settle: (componentId: string, choice: string | ChoiceContext) => boolean }}
 */
export function useAgentCanvas() {
  const ref = useRef(/** @type {AgentCanvasElement | null} */ (null));
  const receive = useCallback((/** @type {Message} */ message) => ref.current?.receive(message) ?? false, []);
  const reset = useCallback(() => ref.current?.reset(), []);
  const settle = useCallback((/** @type {string} */ id, /** @type {string | ChoiceContext} */ choice) => ref.current?.settle(id, choice) ?? false, []);
  return { ref, receive, reset, settle };
}
