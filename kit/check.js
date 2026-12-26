// Checks a `show` input before anything is drawn: the catalog's JSON Schema
// first, then the rules a schema cannot say (totals across the whole answer,
// and a recommendation that must name one of the options).
//
// The errors are written for a model to fix, not for a programmer: each one
// says where (`blocks[1] (Decision).options[0].id`), what is wrong, and what
// is allowed. They are deduplicated and capped, so a long answer with one
// repeated mistake gives a short list.

import Ajv2020 from "ajv/dist/2020.js";
import { LIMITS, SHOW_SCHEMA } from "./catalog.js";

/** How many errors one check reports; the rest are counted, not listed. */
export const MAX_ERRORS = 12;

// `verbose` keeps the schema each error came from, so an error can list the
// properties that are allowed. `discriminator` makes ajv look only at the
// block named in `component`, instead of reporting a failure for all
// fourteen blocks. `validateFormats: false` since the catalog uses none.
const ajv = new Ajv2020({ strict: false, allErrors: true, verbose: true, discriminator: true, validateFormats: false });
const validateSchema = ajv.compile(SHOW_SCHEMA);

/**
 * @typedef {{ ok: true, errors: [] } | { ok: false, errors: string[] }} CheckResult
 */

/**
 * @param {unknown} input What the agent sent to `show`.
 * @returns {CheckResult}
 */
export function check(input) {
  /** @type {string[]} */
  const found = [];

  if (!validateSchema(input)) {
    for (const error of validateSchema.errors ?? []) found.push(describe(error, input));
  }
  // The code-only rules walk the answer as far as its shape allows, so a
  // model hears about a wrong recommendation in the same round as a
  // misspelt property, not one round later.
  found.push(...codeChecks(input));

  const errors = [...new Set(found)];
  if (errors.length === 0) return { ok: true, errors: [] };
  const shown = errors.slice(0, MAX_ERRORS);
  if (errors.length > shown.length) shown.push(`...and ${errors.length - shown.length} more problems of the same kinds. Fix the ones above first.`);
  return { ok: false, errors: shown };
}

/**
 * The rules JSON Schema cannot hold.
 * Written to cope with an answer the schema has refused: it skips what it
 * cannot read.
 * @param {any} input
 * @returns {string[]}
 */
function codeChecks(input) {
  /** @type {string[]} */
  const errors = [];
  let blocks = 0;
  let points = 0;

  /** @param {any[]} list @param {string} path */
  const walk = (list, path) => {
    if (!Array.isArray(list)) return;
    list.forEach((block, i) => {
      if (block === null || typeof block !== "object") return;
      blocks += 1;
      const where = `${path}[${i}] (${block.component})`;
      if (block.component === "Chart" && Array.isArray(block.series)) {
        points += block.series.reduce((/** @type {number} */ n, /** @type {any} */ s) => n + (Array.isArray(s?.points) ? s.points.length : 0), 0);
      }
      if (block.component === "Decision" && Array.isArray(block.options) && typeof block.recommended === "string") {
        const ids = block.options.map((/** @type {any} */ o) => o?.id);
        const repeated = ids.filter((/** @type {string} */ id, /** @type {number} */ k) => ids.indexOf(id) !== k);
        if (repeated.length > 0) errors.push(`${where}.options: ids must be different from each other, but ${[...new Set(repeated)].map((id) => `"${id}"`).join(", ")} appears more than once`);
        for (const [k, option] of block.options.entries()) {
          if (typeof option?.title === "string" && isDeclinePhrase(option.title)) {
            errors.push(
              `${where}.options[${k}].title: "${option.title}" is a way out, not an option. The canvas adds its own "None of these" button to every Decision, so leave this option out and offer only real alternatives`,
            );
          }
        }
        if (ids.length > 0 && !ids.includes(block.recommended)) {
          errors.push(`${where}.recommended: "${block.recommended}" is not one of the option ids. It must be exactly one of: ${ids.map((/** @type {string} */ id) => `"${id}"`).join(", ")}`);
        }
      }
      if (block.component === "Section") walk(block.children, `${path}[${i}].children`);
    });
  };
  walk(input?.blocks, "blocks");

  if (blocks > LIMITS.blocks) errors.push(`blocks: an answer holds at most ${LIMITS.blocks} blocks in all, counting those inside sections, but this one has ${blocks}. Show less, or give the rest as text.`);
  if (points > LIMITS.points) errors.push(`blocks: all the charts together hold at most ${LIMITS.points} points, but this answer has ${points}. Use fewer points, or a table.`);
  return errors;
}

/**
 * Whether an option's title is only a way out, such as "None of these" or
 * "Something else". The canvas draws that choice itself, so an agent that
 * adds one gives the person two. A title that merely contains such words
 * ("Neither tabs nor spaces, use a formatter") is not caught: the check
 * reads the whole title, after the case and the punctuation are set aside.
 * @param {string} title
 * @returns {boolean}
 */
export function isDeclinePhrase(title) {
  const words = title.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  if (/^(none|neither|nothing|other|others|something else|anything else|something different|another option|no option|no preference)$/.test(words)) return true;
  // "None of these", "None of the above", "Neither of them", "Not any of these", with anything after.
  return /^(none|neither|not any|not one) of (these|those|them|the above|the options|the choices|the other|my options)\b/.test(words);
}

/**
 * One ajv error as a sentence a model can act on.
 * @param {import("ajv").ErrorObject} error
 * @param {unknown} input
 * @returns {string}
 */
function describe(error, input) {
  const params = /** @type {any} */ (error.params);
  const parent = /** @type {any} */ (error).parentSchema;
  const data = /** @type {any} */ (error.data);
  const path = readablePath(error.instancePath, input);
  const at = path === "" ? "the input" : path;
  /** The property an error is about, for those errors that name one. */
  const inside = (/** @type {string} */ name) => (path === "" ? name : `${path}.${name}`);

  switch (error.keyword) {
    case "required":
      return `${inside(params.missingProperty)}: this is required but missing${allowedProperties(parent)}`;
    case "additionalProperties":
      return `${inside(params.additionalProperty)}: this property is not allowed here${allowedProperties(parent)}`;
    case "enum":
      return `${at}: must be one of ${params.allowedValues.map((/** @type {unknown} */ v) => JSON.stringify(v)).join(", ")}, but is ${show(error.data)}`;
    case "const":
      return `${at}: must be ${JSON.stringify(params.allowedValue)}, but is ${show(error.data)}`;
    case "type": {
      const wanted = [params.type].flat().join(" or ");
      // Small models often write a list as text that holds JSON. Say plainly
      // that the list itself is wanted.
      const hint = typeof data === "string" && /array|object/.test(wanted) ? `. Send the ${wanted.includes("array") ? "array" : "object"} itself as JSON, not text that contains it` : "";
      return `${at}: must be ${article(wanted)}, but is ${kindOf(error.data)}${hint}`;
    }
    case "minItems":
      return `${at}: must have at least ${params.limit} item${params.limit === 1 ? "" : "s"}, but has ${data?.length ?? 0}${decisionHelp(path)}`;
    case "maxItems":
      return `${at}: must have at most ${params.limit} items, but has ${data?.length ?? 0}${decisionHelp(path)}`;
    case "maxLength":
      return `${at}: is too long. It may have at most ${params.limit} characters, but has ${data?.length ?? 0}`;
    case "minimum":
    case "exclusiveMinimum":
      return `${at}: must be ${error.keyword === "minimum" ? "at least" : "more than"} ${params.limit}, but is ${show(error.data)}`;
    case "pattern":
      return `${at}: ${show(error.data)} is not allowed. ${patternHelp(parent)}`;
    case "discriminator":
      return params.error === "mapping"
        ? `${at}: there is no block called ${show(params.tagValue)}. The component must be one of ${blockNames()}`
        : `${at}: every block needs a "component" naming its kind. It must be one of ${blockNames()}`;
    default:
      return `${at}: ${error.message}`;
  }
}

/**
 * A Decision's options are held to two or three, so a person can compare them.
 * @param {string} path
 */
function decisionHelp(path) {
  return /\.options$/.test(path) ? ". A Decision offers two or three options with exactly one recommended; keep the strongest. The canvas adds its own \"None of these\"" : "";
}

/** @param {any} parent */
function patternHelp(parent) {
  return parent?.description ? `${parent.description}` : `It must match the pattern ${parent?.pattern}.`;
}

/** The block names the catalog allows. */
function blockNames() {
  return SHOW_SCHEMA.$defs.block.oneOf.map((/** @type {any} */ b) => b.$ref.split("/").pop()).join(", ");
}

/**
 * ", and what it allows" for an error about properties.
 * @param {any} schema The schema of the object the error is about.
 */
function allowedProperties(schema) {
  const names = Object.keys(schema?.properties ?? {});
  if (names.length === 0) return "";
  const required = new Set(schema.required ?? []);
  const list = names.map((n) => (required.has(n) ? `${n} (required)` : n)).join(", ");
  return `. The properties allowed here are: ${list}`;
}

/**
 * `/blocks/2/options/0/id` as `blocks[2] (Decision).options[0].id`, naming a
 * block's kind where the path passes through one.
 * @param {string} pointer ajv's JSON pointer.
 * @param {unknown} input
 */
function readablePath(pointer, input) {
  if (pointer === "") return "";
  let node = /** @type {any} */ (input);
  let out = "";
  for (const raw of pointer.slice(1).split("/")) {
    const key = raw.replaceAll("~1", "/").replaceAll("~0", "~");
    node = node?.[key];
    out += /^\d+$/.test(key) ? `[${key}]` : out === "" ? key : `.${key}`;
    if (node && typeof node === "object" && !Array.isArray(node) && typeof node.component === "string") out += ` (${node.component})`;
  }
  return out;
}

/** A value as short text. @param {unknown} value */
function show(value) {
  const text = JSON.stringify(value) ?? String(value);
  return text.length > 60 ? `${text.slice(0, 57)}...` : text;
}

/** @param {string} word */
const article = (word) => (/^[aeiou]/.test(word) ? `an ${word}` : `a ${word}`);

/** @param {unknown} value */
function kindOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  return article(typeof value);
}
