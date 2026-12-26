/**
 * The instructions for a system prompt.
 * @param {{ schema?: boolean, awaitChoice?: boolean }} [options]
 *   `schema` adds the full JSON Schema as text, for a model that was given
 *   only the outline as its tool schema. `awaitChoice` (default true) adds
 *   the note about waiting; leave it out when the host brings answers back
 *   itself, as a message.
 * @returns {string}
 */
export function instructions({ schema, awaitChoice }?: {
    schema?: boolean;
    awaitChoice?: boolean;
}): string;
