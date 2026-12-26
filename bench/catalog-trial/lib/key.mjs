// Reads the DeepSeek key at run time only. The key is returned to the
// caller and never printed, logged or written anywhere.
//
// It comes from DEEPSEEK_API_KEY, or else from an env file (a KEY=value
// file) named by TRIAL_ENV_FILE that holds AW_UPSTREAM_API_KEY, so a key
// kept for another program can be used without copying it.
import { readFileSync } from "node:fs";

/** @returns {string} */
export function deepseekKey() {
  if (process.env.DEEPSEEK_API_KEY) return process.env.DEEPSEEK_API_KEY;
  const file = process.env.TRIAL_ENV_FILE;
  if (!file) throw new Error("set DEEPSEEK_API_KEY, or TRIAL_ENV_FILE to an env file holding AW_UPSTREAM_API_KEY");
  const line = readFileSync(file, "utf8")
    .split("\n")
    .find((l) => l.startsWith("AW_UPSTREAM_API_KEY="));
  if (!line) throw new Error("AW_UPSTREAM_API_KEY not found in the env file");
  return line.slice("AW_UPSTREAM_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
}
