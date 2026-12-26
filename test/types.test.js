// The block types in renderer/types.js are written by hand from the catalog's
// schema. This keeps their names in step with it, so a block added to the
// catalog cannot be forgotten there.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BLOCK_NAMES, root } from "./fixtures.js";

test("renderer/types.js has a type for each block of the catalog, and no other", () => {
  const source = readFileSync(`${root}/renderer/types.js`, "utf8");
  const typed = [...source.matchAll(/@typedef \{\{ component: "(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual([...typed].sort(), [...BLOCK_NAMES].sort());
  const union = source.match(/@typedef \{([^}]*)\} Block\n/)?.[1] ?? "";
  assert.equal(union.split("|").length, BLOCK_NAMES.length, "the Block union lists each one");
});
