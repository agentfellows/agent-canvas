/// <reference path="./jsx.d.ts" />
/**
 * For a host that streams, and would rather push messages than hold a list:
 * give `ref` to the component, then call `receive` as messages arrive.
 *
 *   const canvas = useAgentCanvas();
 *   <AgentCanvas ref={canvas.ref} />
 *   canvas.receive(message);
 *
 * Calls made before the component has mounted do nothing and return false.
 * @returns {{ ref: import("react").RefObject<AgentCanvasElement>, receive: (message: Message) => boolean, reset: () => void, settle: (componentId: string, choice: string) => boolean }}
 */
export function useAgentCanvas(): {
    ref: import("react").RefObject<AgentCanvasElement>;
    receive: (message: Message) => boolean;
    reset: () => void;
    settle: (componentId: string, choice: string) => boolean;
};
/** @typedef {import("../renderer/canvas.js").AgentCanvas} AgentCanvasElement */
/** @typedef {import("../renderer/types.js").Message} Message */
/** @typedef {import("../renderer/types.js").ShowAnswer} ShowAnswer */
/** @typedef {import("../renderer/types.js").Theme} Theme */
/** @typedef {import("../renderer/types.js").CanvasActionDetail} CanvasActionDetail */
/**
 * @typedef {object} AgentCanvasProps
 * @property {Message[]} [messages] A2UI messages. Give the list as it stands:
 *   when it only grows, the new messages are sent; when it is replaced by
 *   something else or gets shorter, the canvas is cleared and drawn again.
 * @property {ShowAnswer} [answer] An answer in the nested form the `show` tool
 *   takes, flattened with the kit's `flatten`. Ignored when `messages` is given.
 * @property {Theme} [theme] `dark` (the default), `light` or `follow-page`.
 * @property {(detail: CanvasActionDetail) => void} [onChoice] Called when the
 *   person chooses in a Decision or Confirm.
 * @property {Record<string, string>} [settled] Choices made earlier, by block
 *   id, shown as already chosen. It only adds choices; to clear them, replace `messages`.
 * @property {string} [className]
 * @property {import("react").CSSProperties} [style]
 */
/**
 * The canvas as a React component. Its size comes from its container.
 * @type {import("react").ForwardRefExoticComponent<AgentCanvasProps & import("react").RefAttributes<AgentCanvasElement>>}
 */
export const AgentCanvas: import("react").ForwardRefExoticComponent<AgentCanvasProps & import("react").RefAttributes<AgentCanvasElement>>;
export type AgentCanvasElement = import("../renderer/canvas.js").AgentCanvas;
export type Message = import("../renderer/types.js").Message;
export type ShowAnswer = import("../renderer/types.js").ShowAnswer;
export type Theme = import("../renderer/types.js").Theme;
export type CanvasActionDetail = import("../renderer/types.js").CanvasActionDetail;
export type AgentCanvasProps = {
    /**
     * A2UI messages. Give the list as it stands:
     * when it only grows, the new messages are sent; when it is replaced by
     * something else or gets shorter, the canvas is cleared and drawn again.
     */
    messages?: import("../renderer/types.js").Message[] | undefined;
    /**
     * An answer in the nested form the `show` tool
     * takes, flattened with the kit's `flatten`. Ignored when `messages` is given.
     */
    answer?: import("../renderer/types.js").ShowAnswer | undefined;
    /**
     * `dark` (the default), `light` or `follow-page`.
     */
    theme?: import("../renderer/types.js").Theme | undefined;
    /**
     * Called when the
     * person chooses in a Decision or Confirm.
     */
    onChoice?: ((detail: CanvasActionDetail) => void) | undefined;
    /**
     * Choices made earlier, by block
     * id, shown as already chosen. It only adds choices; to clear them, replace `messages`.
     */
    settled?: Record<string, string> | undefined;
    className?: string | undefined;
    style?: import("react").CSSProperties | undefined;
};
