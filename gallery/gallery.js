// The gallery page: every block's example from the catalog's instructions,
// some hand-made extras, and real answers from the catalog trial, each drawn
// by a real <agent-canvas>. Served over http from the repository root.
//
//   index.html                      all entries, with controls
//   index.html?entry=ID&theme=dark  one entry alone (what the screenshot script loads)
//
// Parameters: theme = dark (the default) | light | follow-page, page = light | dark.

import "../renderer/canvas.js";
import { flatten } from "../renderer/kit/flatten.js";
import { EXTRAS } from "./examples.js";

const params = new URLSearchParams(location.search);
const theme = params.get("theme") ?? "dark";
const page = params.get("page") ?? (theme === "light" ? "light" : "dark");
document.body.dataset.page = page;

/**
 * @typedef {object} Entry
 * @property {string} id
 * @property {string} group
 * @property {string} title
 * @property {any[]} messages
 * @property {Array<[string, string]>} [settle]
 */

/** @returns {Promise<Entry[]>} */
async function loadEntries() {
  /** @type {Entry[]} */
  const entries = [];

  const instructions = await (await fetch("../catalog/instructions.md")).text();
  for (const match of instructions.matchAll(/```json\n(.*?)\n```/gs)) {
    const block = JSON.parse(match[1]);
    if (block.component === "Section") block.children = [{ component: "Text", text: "Blocks go inside a section, in order." }];
    entries.push({ id: `example-${block.component.toLowerCase()}`, group: "Catalog examples", title: block.component, messages: flatten({ blocks: [block] }) });
  }

  for (const extra of EXTRAS) {
    entries.push({ id: extra.id, group: "More cases", title: extra.title, messages: extra.messages ?? flatten(extra.show ?? { blocks: [] }), settle: extra.settle });
  }

  const rows = (await (await fetch("../bench/catalog-trial/results/trials.jsonl")).text())
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((r) => r.round === "main" && r.model === "deepseek" && r.final_payload);
  for (const r of rows) {
    const id = `deepseek-${r.arm}-${r.task}-${r.try}`;
    if (r.arm === "B") {
      // Arm B: the nested answer of the `show` tool, made flat by the kit.
      entries.push({ id, group: "Trial answers, nested (arm B)", title: `${r.task}, try ${r.try}`, messages: flatten(r.final_payload) });
    } else if (r.arm === "C") {
      // Arm C: the agent's own flat A2UI components, drawn as they are.
      const surfaceId = "trial";
      entries.push({
        id,
        group: "Trial answers, flat (arm C)",
        title: `${r.task}, try ${r.try}`,
        messages: [
          { version: "v1.0", createSurface: { surfaceId, catalogId: "https://agent-canvas.example/catalogs/results/v1/catalog.json" } },
          { version: "v1.0", updateComponents: { surfaceId, components: r.final_payload.components } },
        ],
      });
    }
  }
  return entries;
}

/**
 * @param {Entry} entry
 * @returns {HTMLElement}
 */
function canvasFor(entry) {
  const canvas = /** @type {any} */ (document.createElement("agent-canvas"));
  canvas.setAttribute("theme", theme);
  canvas.dataset.entry = entry.id;
  for (const message of entry.messages) canvas.receive(message);
  for (const [id, choice] of entry.settle ?? []) canvas.settle(id, choice);
  canvas.addEventListener("canvas-action", (/** @type {CustomEvent} */ e) => {
    const log = document.querySelector("#log");
    if (log) log.textContent = `canvas-action: ${JSON.stringify(e.detail)}`;
  });
  return canvas;
}

const entries = await loadEntries();
// The screenshot script reads this to know what to capture.
/** @type {any} */ (window).__entries = entries.map((e) => e.id);

const main = document.querySelector("main");
if (!main) throw new Error("the page has no <main>");

const only = params.get("entry");
if (only) {
  const entry = entries.find((e) => e.id === only);
  if (!entry) throw new Error(`no gallery entry named ${only}`);
  main.classList.add("stage");
  main.append(canvasFor(entry));
  // The screenshot script checks that each of these strings shows as text.
  /** @type {any} */ (window).__strings = markupLike(entry.messages);
} else {
  const controls = document.querySelector("#controls");
  controls?.append(
    select("Canvas theme", "theme", ["dark", "light", "follow-page"], theme),
    select("Page", "page", ["light", "dark"], page),
  );
  let group = "";
  for (const entry of entries) {
    if (entry.group !== group) {
      group = entry.group;
      const h2 = document.createElement("h2");
      h2.textContent = group;
      main.append(h2);
    }
    const section = document.createElement("section");
    section.className = "entry";
    section.id = entry.id;
    const title = document.createElement("h3");
    title.textContent = entry.title;
    const canvas = canvasFor(entry);
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Text form";
    const pre = document.createElement("pre");
    pre.textContent = /** @type {any} */ (canvas).toText();
    details.append(summary, pre);
    section.append(title, canvas, details);
    main.append(section);
  }
}
document.documentElement.dataset.ready = "true";

/**
 * A labelled select that reloads the page with its choice.
 * @param {string} label
 * @param {string} key
 * @param {string[]} options
 * @param {string} current
 */
function select(label, key, options, current) {
  const wrap = document.createElement("label");
  wrap.textContent = `${label} `;
  const el = document.createElement("select");
  for (const option of options) {
    const o = document.createElement("option");
    o.value = option;
    o.textContent = option;
    o.selected = option === current;
    el.append(o);
  }
  el.addEventListener("change", () => {
    const next = new URLSearchParams(location.search);
    next.set(key, el.value);
    if (key === "theme" && !params.has("page")) next.delete("page");
    location.search = next.toString();
  });
  wrap.append(el);
  return wrap;
}

/**
 * Every string in some JSON that has something tag-shaped in it, such as
 * `<img src=x>`, so the checks can prove it was shown as text.
 * @param {unknown} value
 * @returns {string[]}
 */
function markupLike(value) {
  if (typeof value === "string") return /<[a-zA-Z!/]/.test(value) ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(markupLike);
  if (value && typeof value === "object") return Object.values(value).flatMap(markupLike);
  return [];
}
