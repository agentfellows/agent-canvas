/**
 * The full schema as a tool input. `$schema` and `$id` are dropped: the
 * `$ref`s inside are all `#/$defs/...`, which a tool schema resolves on its
 * own, and a stray `$id` can make a client try to fetch an address.
 * @returns {any}
 */
export function fullInputSchema(): any;
/**
 * The `show` tool as an MCP server lists it.
 * @param {{ outline?: boolean }} [options]
 */
export function mcpShowTool(options?: {
    outline?: boolean;
}): {
    name: string;
    title: string;
    description: string;
    inputSchema: any;
};
/** The `await_choice` tool as an MCP server lists it. */
export function mcpAwaitChoiceTool(): {
    name: string;
    title: string;
    description: string;
    inputSchema: any;
};
/**
 * The `show` tool as an OpenAI-style function (`tools` in chat completions).
 * @param {{ outline?: boolean }} [options]
 */
export function openaiShowTool(options?: {
    outline?: boolean;
}): {
    type: "function";
    function: {
        name: string;
        description: string;
        parameters: any;
    };
};
/** The `await_choice` tool as an OpenAI-style function. */
export function openaiAwaitChoiceTool(): {
    type: "function";
    function: {
        name: string;
        description: string;
        parameters: any;
    };
};
/**
 * The `show` tool as an Anthropic-style tool (`tools` in the Messages API).
 * @param {{ outline?: boolean }} [options]
 */
export function anthropicShowTool(options?: {
    outline?: boolean;
}): {
    name: string;
    description: string;
    input_schema: any;
};
/** The `await_choice` tool as an Anthropic-style tool. */
export function anthropicAwaitChoiceTool(): {
    name: string;
    description: string;
    input_schema: any;
};
export const SHOW_NAME: "show";
export const AWAIT_CHOICE_NAME: "await_choice";
/** What the model reads to decide when to call `show`. */
export const SHOW_DESCRIPTION: string;
export const AWAIT_CHOICE_DESCRIPTION: string;
/**
 * The short schema: enough for a model to start, with none of the catalog's
 * detail. See the note at the top of the file for who gets it.
 * @type {any}
 */
export const SHOW_OUTLINE: any;
/** The input schema of `await_choice`. @type {any} */
export const AWAIT_CHOICE_SCHEMA: any;
