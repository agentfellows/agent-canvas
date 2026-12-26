// Writes the TypeScript declarations (.d.ts) into types/, from the JSDoc
// comments in the code, and with --check says whether the committed ones are
// still current. They are committed so that a person who installs this from
// git needs no build step to get types; `npm run check` fails when someone
// changes a type and forgets to run `npm run types`.
//
//   npm run types
//   npm run types:check

import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const committed = join(root, "types");
const check = process.argv.includes("--check");

const out = mkdtempSync(join(tmpdir(), "agent-canvas-types-"));
try {
  execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", join(root, "tsconfig.types.json"), "--outDir", out], { cwd: root, stdio: "inherit" });
  // tsc only writes what it makes from JavaScript; this one is written by hand.
  cpSync(join(root, "react/jsx.d.ts"), join(out, "react/jsx.d.ts"));
  // tsc drops the line of react/index.js that loads it, so put it back: importing
  // "agent-canvas/react" is what makes `<agent-canvas>` known to JSX.
  const reactIndex = join(out, "react/index.d.ts");
  writeFileSync(reactIndex, `/// <reference path="./jsx.d.ts" />\n${readFileSync(reactIndex, "utf8")}`);

  if (!check) {
    rmSync(committed, { recursive: true, force: true });
    cpSync(out, committed, { recursive: true });
    console.log(`types written: ${list(out).length} files in types/`);
  } else {
    const fresh = list(out);
    const have = existsSync(committed) ? list(committed) : [];
    const problems = [
      ...fresh.filter((f) => !have.includes(f)).map((f) => `types/${f} is missing`),
      ...have.filter((f) => !fresh.includes(f)).map((f) => `types/${f} is left over`),
      ...fresh.filter((f) => have.includes(f) && readFileSync(join(out, f), "utf8") !== readFileSync(join(committed, f), "utf8")).map((f) => `types/${f} is out of date`),
    ];
    if (problems.length > 0) {
      console.error(`${problems.join("\n")}\nRun \`npm run types\` and commit the result.`);
      process.exitCode = 1;
    } else {
      console.log(`types are current (${fresh.length} files)`);
    }
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}

/** @param {string} dir @returns {string[]} Every file under dir, as a sorted relative path. */
function list(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)))
    .sort();
}
