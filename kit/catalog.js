// Reads the catalog's files once, so every part of the kit shares one copy.
// The catalog is the single source of truth: the kit never repeats its
// schema or its instructions, it reads them from catalog/.

import { readFileSync } from "node:fs";

// `new URL(path, import.meta.url)` builds a path relative to this file, so
// the kit works from any directory it is run from.
const read = (/** @type {string} */ path) => readFileSync(new URL(`../catalog/${path}`, import.meta.url), "utf8");

/** The full JSON Schema of the `show` tool's input (catalog/show.json). @type {any} */
export const SHOW_SCHEMA = JSON.parse(read("show.json"));

/** The catalog's instructions, as written for an agent (catalog/instructions.md). */
export const CATALOG_INSTRUCTIONS = read("instructions.md").trim();

/** The catalog's limits (RFC 0001, Security considerations). */
export const LIMITS = { blocks: 200, rows: 500, points: 1000, string: 10000 };
