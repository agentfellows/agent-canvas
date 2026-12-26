// The catalog's instructions, ready for a system prompt. The text comes from
// catalog/instructions.md (one source of truth); this file only adds the two
// short notes about how to send blocks and how to wait for a choice.

import { CATALOG_INSTRUCTIONS, SHOW_SCHEMA } from "./catalog.js";

const HOW_TO_SEND = `## How to send blocks

Call \`show\` with \`{"blocks": [...]}\`. Each block is an object with a \`component\` name and its properties. Blocks have no \`id\`. A \`Section\` holds other blocks directly in its \`children\`. If \`show\` refuses a call, fix everything it lists and call it again with the whole answer.`;

const HOW_TO_WAIT = `## Waiting for a choice

After you show a \`Decision\` or \`Confirm\`, the person answers on the canvas. Call \`await_choice\` with the surface id \`show\` gave you to receive their answer, then go on from it. The answer may be that the person chose none of your options (the canvas gives every decision a way out), and it may carry a note in their own words: read it as what they want, and go on from there. Do not ask the same question again in text.`;

/**
 * The instructions for a system prompt.
 * @param {{ schema?: boolean, awaitChoice?: boolean }} [options]
 *   `schema` adds the full JSON Schema as text, for a model that was given
 *   only the outline as its tool schema. `awaitChoice` (default true) adds
 *   the note about waiting; leave it out when the host brings answers back
 *   itself, as a message.
 * @returns {string}
 */
export function instructions({ schema = false, awaitChoice = true } = {}) {
  const parts = [CATALOG_INSTRUCTIONS, HOW_TO_SEND];
  if (awaitChoice) parts.push(HOW_TO_WAIT);
  if (schema) {
    const { $schema, $id, ...rest } = SHOW_SCHEMA;
    parts.push(`## Schema\n\nThe input of \`show\` must be valid against this JSON Schema (draft 2020-12).\n\n\`\`\`json\n${JSON.stringify(rest)}\n\`\`\``);
  }
  return parts.join("\n\n");
}
