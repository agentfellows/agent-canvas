// Reads the DeepSeek key from the shared env file at run time only. The key
// is returned to the caller and never printed, logged or written anywhere.
import { readFileSync } from "node:fs";

const ENV_FILE = "/Users/Shared/research-desk/env/agent-workspace";

/** @returns {string} */
export function deepseekKey() {
  const line = readFileSync(ENV_FILE, "utf8")
    .split("\n")
    .find((l) => l.startsWith("AW_UPSTREAM_API_KEY="));
  if (!line) throw new Error("AW_UPSTREAM_API_KEY not found in the env file");
  return line.slice("AW_UPSTREAM_API_KEY=".length).trim().replace(/^["']|["']$/g, "");
}
