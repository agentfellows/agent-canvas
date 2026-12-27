// Assembles the guide into one self-contained folder, `dist-site/` (or the
// folder given as the first argument). Nothing is edited on the way: the
// pages in site/ are copied beside the renderer's own files, the pieces of
// the kit a browser can load, and the catalog, so the live canvases on the
// pages run the real code of this repository.
//
//   npm run site
//   node scripts/site.mjs ../somewhere/canvas
//
// Every path in the folder is relative, so it can be copied under any
// address, for example the `canvas/` folder of agentfellows.dev.
//
// The catalog's two schemas are also placed at catalogs/results/v2/, which
// is where their `$id` addresses point. Nothing fetches them at run time.

import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * @param {string} [target] The folder to build, emptied first.
 * @returns {string} Its absolute path.
 */
export function assembleSite(target = join(root, "dist-site")) {
  const out = resolve(target);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const copy = (/** @type {string} */ from, /** @type {string} */ to = from) => cpSync(join(root, from), join(out, to), { recursive: true });
  cpSync(join(root, "site"), out, { recursive: true });

  // The renderer: its modules only, not the screenshots or the script that makes them.
  mkdirSync(join(out, "renderer"));
  cpSync(join(root, "renderer"), join(out, "renderer"), {
    recursive: true,
    filter: (path) => !/\/renderer\/(shots|sheets)(\/|$)/.test(path) && !path.endsWith("shots.mjs"),
  });

  // The two files of the kit that run in a browser. The rest needs Node.
  mkdirSync(join(out, "kit"));
  copy("kit/flatten.js");
  copy("kit/choice.js");

  mkdirSync(join(out, "catalog"));
  copy("catalog/instructions.md");
  copy("catalog/conformance.json");
  copy("catalog/CONFORMANCE.md");

  mkdirSync(join(out, "catalogs/results/v2"), { recursive: true });
  copy("catalog/results.json", "catalogs/results/v2/catalog.json");
  copy("catalog/show.json", "catalogs/results/v2/show.json");
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = assembleSite(process.argv[2]);
  console.log(`the guide is in ${out}`);
}
