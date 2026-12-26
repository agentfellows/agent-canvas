// Takes local paths and personal names out of anything that is committed.
// The names are read at run time (the login, the git user's name and email),
// so this file holds none of them.

import { execFileSync } from "node:child_process";
import { userInfo } from "node:os";

/** @returns {string[]} The strings that must not appear in a committed file. */
function privateWords() {
  /** @type {string[]} */
  const words = [];
  try {
    words.push(userInfo().username);
  } catch {}
  for (const key of ["user.name", "user.email"]) {
    try {
      const value = execFileSync("git", ["config", key], { encoding: "utf8" }).trim();
      if (value) words.push(value, ...value.split(/\s+/));
    } catch {}
  }
  for (const key of ["HOME", "CLAUDE_JOB_DIR", "TMPDIR"]) if (process.env[key]) words.push(process.env[key]);
  // Longest first, so a full path goes before the pieces inside it.
  return [...new Set(words)].filter((w) => w.length >= 3).sort((a, b) => b.length - a.length);
}

const WORDS = privateWords();

/**
 * @param {string} text
 * @returns {string}
 */
export function scrub(text) {
  let out = text;
  for (const word of WORDS) out = out.split(word).join("<local>");
  return out
    .replace(/(\/Users|\/home|\/private\/var|\/var\/folders)\/[^\s"'\\)]*/g, "<path>")
    // The canvas window's address carries a random token that is only good for one run.
    .replace(/(http:\/\/127\.0\.0\.1:)\d+\/[\w-]{20,}\//g, "$1<port>/<token>/")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "<email>");
}

/** The words to refuse, for a last check before committing. */
export const PRIVATE_WORDS = WORDS;
