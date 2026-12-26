// The agent kit: what an application needs to let an agent answer with the
// catalog's blocks. See RFC 0001, section 4.

export { answer, repairMessage, salvage, EMPTY_FALLBACK } from "./answer.js";
export { check, MAX_ERRORS } from "./check.js";
export { choiceMessage, ChoiceError, findComponent, questionsIn } from "./choice.js";
export { A2UI_VERSION, CATALOG_ID, flatten, flattenComponents } from "./flatten.js";
export { instructions } from "./instructions.js";
export {
  AWAIT_CHOICE_DESCRIPTION,
  AWAIT_CHOICE_NAME,
  AWAIT_CHOICE_SCHEMA,
  SHOW_DESCRIPTION,
  SHOW_NAME,
  SHOW_OUTLINE,
  anthropicAwaitChoiceTool,
  anthropicShowTool,
  fullInputSchema,
  mcpAwaitChoiceTool,
  mcpShowTool,
  openaiAwaitChoiceTool,
  openaiShowTool,
} from "./tool.js";
