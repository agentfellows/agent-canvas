// Turns the nested answer an agent writes through the `show` tool
// (catalog/show.json) into A2UI's flat messages, which is what goes on the
// wire and into the canvas. Models write nested JSON most reliably (RFC 0001,
// section 4), so the kit nests for them and flattens for the protocol.
//
// Identifiers are made here, so the agent never has to invent or link them.
// They follow A2UI's rule for a component id: a letter or underscore, then
// letters, digits or underscores, such as `callout_3`. One block is `root`.

/** @typedef {import("../renderer/types.js").Component} Component */
/** @typedef {import("../renderer/types.js").Message} Message */

/** The catalog's address; `test/flatten.test.js` checks it matches catalog/results.json. */
export const CATALOG_ID = "https://agentfellows.dev/canvas/catalogs/results/v2/catalog.json";

/** The A2UI version the messages are written in. */
export const A2UI_VERSION = "v1.0";

/**
 * A nested block, as `show` takes it. A Section holds blocks in `children`.
 * @typedef {{ component: string, [property: string]: any }} NestedBlock
 */

/**
 * The flat list of components for a nested answer.
 *
 * One block becomes `root` itself. Several are put under a `Section` with an
 * empty title, which draws no heading, because A2UI starts from one root.
 * @param {{ blocks: NestedBlock[] }} show
 * @returns {Component[]}
 */
export function flattenComponents(show) {
  const blocks = (Array.isArray(show?.blocks) ? show.blocks : []).filter(isBlock);
  /** @type {Component[]} */
  const out = [];
  /** @type {Map<string, number>} */
  const counts = new Map();

  /** A fresh id such as `table_2`: the block's name in lower case and a count. */
  const nextId = (/** @type {string} */ name) => {
    const n = (counts.get(name) ?? 0) + 1;
    counts.set(name, n);
    const base = name.toLowerCase().replace(/[^a-z0-9_]/g, "_");
    return `${/^[a-z_]/.test(base) ? base : `b_${base}`}_${n}`;
  };

  /**
   * @param {NestedBlock} block
   * @param {string} id
   * @returns {string}
   */
  const add = (block, id) => {
    const { children, ...rest } = block;
    /** @type {Component} */
    const component = { id, ...rest };
    // Reserve the block's place first, so a parent comes before its children.
    out.push(component);
    if (block.component === "Section") {
      component.children = (Array.isArray(children) ? children : []).filter(isBlock).map((child) => add(child, nextId(child.component)));
    }
    return id;
  };

  if (blocks.length === 1) {
    add(blocks[0], "root");
  } else {
    /** @type {Component} */
    const root = { id: "root", component: "Section", title: "", children: [] };
    out.push(root);
    root.children = blocks.map((block) => add(block, nextId(block.component)));
  }
  return out;
}

/**
 * The A2UI messages for a nested answer: create the surface, then send its
 * components.
 * @param {{ blocks: NestedBlock[] }} show
 * @param {{ surfaceId?: string, catalogId?: string }} [options]
 * @returns {Message[]}
 */
export function flatten(show, { surfaceId = "answer", catalogId = CATALOG_ID } = {}) {
  return [
    { version: A2UI_VERSION, createSurface: { surfaceId, catalogId } },
    { version: A2UI_VERSION, updateComponents: { surfaceId, components: flattenComponents(show) } },
  ];
}

/** @param {unknown} value @returns {value is NestedBlock} */
function isBlock(value) {
  return value !== null && typeof value === "object" && typeof (/** @type {any} */ (value).component) === "string";
}
