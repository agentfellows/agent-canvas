// The three arms of the trial: what each one gives the model, and how its
// answer is checked. Everything the arms share lives here, so they stay fair.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const basic = readJson(join(here, "..", "a2ui", "catalog.json"));
const common = readJson(join(here, "..", "a2ui", "common_types.json"));
const results = readJson(join(root, "catalog", "results.json"));
const show = readJson(join(root, "catalog", "show.json"));
const resultsInstructions = readFileSync(join(root, "catalog", "instructions.md"), "utf8");

/** Same frame for every arm. */
export const FRAME =
  "You answer by calling the tool. Choose components that show the answer clearly.";

// ---------------------------------------------------------------- bundling

/** Rewrites A2UI's cross-file references into references inside one document. */
function inlineRefs(value) {
  const text = JSON.stringify(value)
    .replaceAll('"common_types.json#/$defs/', '"#/$defs/')
    .replaceAll('"#/components/', '"#/$defs/');
  return JSON.parse(text);
}

/** Names of the `#/$defs/X` references inside a value. */
function refsIn(value) {
  return [...JSON.stringify(value).matchAll(/"#\/\$defs\/([A-Za-z0-9_]+)"/g)].map((m) => m[1]);
}

/** Every common type the given definitions use, directly or through each other. */
function commonClosure(defs) {
  const found = {};
  const queue = refsIn(defs);
  while (queue.length > 0) {
    const name = queue.pop();
    if (name in found || name in defs || !(name in common.$defs)) continue;
    found[name] = JSON.parse(JSON.stringify(common.$defs[name]).replaceAll('"common_types.json#/$defs/', '"#/$defs/'));
    queue.push(...refsIn(found[name]));
  }
  return found;
}

/** ComponentCommon as the agent is shown it: just the id (see the README). */
const COMMON_FOR_PROMPT = {
  type: "object",
  properties: { id: { $ref: "#/$defs/ComponentId" } },
  required: ["id"],
};

/**
 * One JSON Schema for a flat arm's whole tool input. `forPrompt` swaps in the
 * short ComponentCommon; validation uses the real one.
 */
function flatBundle(catalog, { forPrompt, withDataModel }) {
  const own = { ...inlineRefs(catalog.components), anyComponent: inlineRefs(catalog.$defs.anyComponent) };
  if (catalog.$defs.Weight) own.Weight = catalog.$defs.Weight;
  // Validation always uses A2UI's real ComponentCommon, so `id` is checked
  // as A2UI checks it, even for components that do not mention it.
  own.ComponentCommon = forPrompt
    ? COMMON_FOR_PROMPT
    : JSON.parse(JSON.stringify(common.$defs.ComponentCommon).replaceAll('"#/$defs/', '"#/$defs/'));
  const defs = { ...own, ...commonClosure(own) };
  const properties = {
    components: {
      type: "array",
      minItems: 1,
      maxItems: 200,
      description: "The components of the answer. One has the id root.",
      items: { $ref: "#/$defs/anyComponent" },
    },
  };
  if (withDataModel) properties.dataModel = { type: "object", description: "Values the components can bind to with {\"@path\": \"/pointer\"}." };
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    properties,
    required: ["components"],
    additionalProperties: false,
    $defs: defs,
  };
}


// ------------------------------------------------------ what the model reads

/** A2UI's own words, trimmed: the catalog's instructions and the guide's rules for agents. */
function basicInstructions() {
  const guide = readFileSync(join(here, "..", "a2ui", "basic_catalog_implementation_guide.md"), "utf8");
  // The guide is written for renderer authors. An agent needs the component
  // list and the property mapping, so keep the "Components" part up to the
  // functions, and cut the identifier rules and rendering notes.
  const start = guide.indexOf("## 1. Components");
  const end = guide.indexOf("## 2.");
  const components = guide
    .slice(start, end === -1 ? undefined : end)
    .split("\n")
    .filter((l) => !l.startsWith("**Rendering Guidelines:**"))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return `${basic.instructions.split("\n## Examples")[0].trim()}\n\n## Components\n\n${components.replace("## 1. Components\n", "")}\n\n## How to send components\n\nEvery component has an \`id\` and a \`component\` name. Containers refer to their children by id; children are never written inline. One component has the id \`root\`; it is where drawing starts. Put values the components bind to in \`dataModel\`, or write literal values.`;
}

const NESTED_NOTE = `## How to send blocks

Call \`show\` with \`{"blocks": [...]}\`. Each block is an object with a \`component\` name and its properties. Blocks have no \`id\`. A \`Section\` holds other blocks directly in its \`children\`.`;

/**
 * @typedef {object} Arm
 * @property {string} id            "A", "B" or "C".
 * @property {string} tool          The tool's name.
 * @property {boolean} flat         Components with ids, or nested blocks.
 * @property {object} parameters    The simplified tool parameters (same shape across arms).
 * @property {string} system        The whole system prompt.
 * @property {(input: any) => string[]} validate  Error messages; empty when valid.
 * @property {string} schemaText    The schema as shown in the prompt.
 */

const looseFlat = (withDataModel) => ({
  type: "object",
  properties: {
    components: {
      type: "array",
      description: "The components. One has the id root.",
      items: { type: "object", properties: { id: { type: "string" }, component: { type: "string" } }, required: ["id", "component"] },
    },
    ...(withDataModel ? { dataModel: { type: "object" } } : {}),
  },
  required: ["components"],
});
const looseNested = {
  type: "object",
  properties: {
    blocks: { type: "array", description: "The blocks, top to bottom.", items: { type: "object", properties: { component: { type: "string" } }, required: ["component"] } },
  },
  required: ["blocks"],
};

const systemPrompt = (intro, instructions, schema) =>
  `${FRAME}\n\n${intro}\n\n${instructions}\n\n## Schema\n\nThe tool's input must be valid against this JSON Schema (draft 2020-12). The tool's own parameter list is a short outline of it.\n\n\`\`\`json\n${schema}\n\`\`\``;

// -------------------------------------------------------------- validation

/** Short, readable messages from ajv's error list. */
function messages(errors, prefix = "") {
  return (errors ?? [])
    .filter((e) => !["oneOf", "anyOf", "if"].includes(e.keyword) || errors.length === 1)
    .slice(0, 8)
    .map((e) => `${prefix}${e.instancePath || "/"} ${e.message}${e.params?.additionalProperty ? ` ('${e.params.additionalProperty}')` : ""}${e.params?.unevaluatedProperty ? ` ('${e.params.unevaluatedProperty}')` : ""}${e.params?.allowedValues ? ` (${e.params.allowedValues.join(", ")})` : ""}`);
}

/** Properties holding ids of other components, per component, for each flat catalog. */
function childIds(c) {
  const ids = [];
  const add = (v) => typeof v === "string" && ids.push(v);
  if (Array.isArray(c.children)) c.children.forEach(add);
  else if (c.children && typeof c.children === "object") add(c.children.componentId);
  add(c.child);
  add(c.trigger);
  add(c.content);
  if (Array.isArray(c.tabs)) c.tabs.forEach((t) => add(t?.child));
  return ids;
}

/** Structure checks every flat answer must pass: unique ids, `root`, children exist, no cycles. */
function flatStructure(components) {
  const errors = [];
  const byId = new Map();
  for (const [i, c] of components.entries()) {
    if (typeof c?.id !== "string") continue;
    if (byId.has(c.id)) errors.push(`components[${i}]: duplicate id '${c.id}'`);
    byId.set(c.id, c);
  }
  if (!byId.has("root")) errors.push("no component has the id 'root'");
  for (const [i, c] of components.entries()) {
    for (const id of childIds(c ?? {})) {
      if (!byId.has(id)) errors.push(`components[${i}] ('${c.id}') refers to a child id '${id}' that does not exist`);
    }
  }
  // A depth-first walk from every component finds a cycle if one exists.
  const state = new Map(); // id -> 1 (visiting) | 2 (done)
  const visit = (id, path) => {
    if (state.get(id) === 2 || !byId.has(id)) return;
    if (state.get(id) === 1) {
      errors.push(`cycle: ${[...path, id].join(" -> ")}`);
      return;
    }
    state.set(id, 1);
    for (const child of childIds(byId.get(id))) visit(child, [...path, id]);
    state.set(id, 2);
  };
  for (const id of byId.keys()) visit(id, []);
  return errors;
}

/** Checks JSON Schema cannot make, for our catalog (both forms). */
function resultsSemantics(block, where, errors) {
  if (block?.component === "Decision" && Array.isArray(block.options)) {
    const ids = block.options.map((o) => o?.id);
    if (new Set(ids).size !== ids.length) errors.push(`${where}: option ids must be unique`);
    if (!ids.includes(block.recommended)) errors.push(`${where}: 'recommended' (${JSON.stringify(block.recommended)}) is not one of the option ids (${ids.join(", ")})`);
  }
  if (block?.component === "Chart" && Array.isArray(block.series)) {
    const total = block.series.reduce((n, s) => n + (Array.isArray(s?.points) ? s.points.length : 0), 0);
    if (total > 1000) errors.push(`${where}: a chart holds at most 1,000 points in all, this has ${total}`);
  }
}

function makeFlatValidator(bundle, names, extra) {
  const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false });
  const full = ajv.compile(bundle);
  const branches = Object.fromEntries(
    names.map((n) => [n, ajv.compile({ $ref: `#/$defs/${n}`, $defs: bundle.$defs })]),
  );
  const commonCheck = ajv.compile({ $ref: "#/$defs/ComponentCommon", $defs: bundle.$defs });
  const top = ajv.compile({ ...bundle, properties: { ...bundle.properties, components: { type: "array", minItems: 1, maxItems: 200, items: { type: "object" } } } });
  return {
    full: (input) => full(input),
    validate(input) {
      if (input === null || typeof input !== "object" || Array.isArray(input)) return ["the input must be an object with a 'components' array"];
      if (!top(input)) return messages(top.errors);
      const errors = [];
      for (const [i, c] of input.components.entries()) {
        const check = branches[c?.component];
        if (!check) {
          errors.push(`components[${i}]: unknown component ${JSON.stringify(c?.component)}; use one of ${names.join(", ")}`);
          continue;
        }
        const found = [];
        if (!commonCheck(c)) found.push(...messages(commonCheck.errors, `components[${i}] (${c.component}) `));
        if (!check(c)) found.push(...messages(check.errors, `components[${i}] (${c.component}, id ${JSON.stringify(c.id)}) `));
        errors.push(...new Set(found));
        extra?.(c, `components[${i}] (${c.component})`, errors);
      }
      errors.push(...flatStructure(input.components));
      return errors;
    },
  };
}

function makeNestedValidator() {
  const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false, discriminator: true });
  const full = ajv.compile(show);
  return {
    full: (input) => full(input),
    validate(input) {
      if (input === null || typeof input !== "object" || Array.isArray(input)) return ["the input must be an object with a 'blocks' array"];
      const errors = [];
      if (!full(input)) {
        errors.push(...messages(full.errors.filter((e) => !(e.keyword === "oneOf" && e.params?.passingSchemas === null && full.errors.length > 1))));
      }
      let count = 0;
      const walk = (blocks, path) => {
        if (!Array.isArray(blocks)) return;
        for (const [i, b] of blocks.entries()) {
          count += 1;
          resultsSemantics(b, `${path}[${i}] (${b?.component})`, errors);
          if (b?.component === "Section") walk(b.children, `${path}[${i}].children`);
        }
      };
      walk(input.blocks, "blocks");
      if (count > 200) errors.push(`an answer holds at most 200 blocks in all, this has ${count}`);
      return errors;
    },
  };
}

// ------------------------------------------------------------------- arms

const basicNames = Object.keys(basic.components);
const resultNames = Object.keys(results.components);

const aPrompt = flatBundle(basic, { forPrompt: true, withDataModel: true });
const aValid = flatBundle(basic, { forPrompt: false, withDataModel: true });
const cPrompt = flatBundle(results, { forPrompt: true, withDataModel: false });
const cValid = flatBundle(results, { forPrompt: false, withDataModel: false });
// A's catalog has no catalog-level rule that needs the data model checked
// beyond its schema, so validation is the schema plus the structure checks.
const aV = makeFlatValidator(aValid, basicNames);
const cV = makeFlatValidator(cValid, resultNames, resultsSemantics);
const bV = makeNestedValidator();

const aSchemaText = JSON.stringify(aPrompt);
const bSchemaText = JSON.stringify(show);
const cSchemaText = JSON.stringify(cPrompt);

/** @type {Record<string, Arm>} */
export const ARMS = {
  A: {
    id: "A",
    tool: "render",
    flat: true,
    parameters: looseFlat(true),
    system: systemPrompt("Catalog: A2UI's basic catalog, v1.0.", basicInstructions(), aSchemaText),
    schemaText: aSchemaText,
    validate: (input) => aV.validate(input),
    fullSchemaOk: (input) => aV.full(input),
    toolDescription: "Draws the answer as A2UI components from the basic catalog.",
  },
  B: {
    id: "B",
    tool: "show",
    flat: false,
    parameters: looseNested,
    system: systemPrompt("Catalog: the agent-canvas result catalog, nested.", `${resultsInstructions.trim()}\n\n${NESTED_NOTE}`, bSchemaText),
    schemaText: bSchemaText,
    validate: (input) => bV.validate(input),
    fullSchemaOk: (input) => bV.full(input),
    toolDescription: "Shows the answer to the person as blocks of the result catalog.",
  },
  C: {
    id: "C",
    tool: "render",
    flat: true,
    parameters: looseFlat(false),
    system: systemPrompt("Catalog: the agent-canvas result catalog, as flat A2UI components.", results.instructions.trim(), cSchemaText),
    schemaText: cSchemaText,
    validate: (input) => cV.validate(input),
    fullSchemaOk: (input) => cV.full(input),
    toolDescription: "Draws the answer as A2UI components from the result catalog.",
  },
};
