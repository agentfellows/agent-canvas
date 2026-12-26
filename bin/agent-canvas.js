#!/usr/bin/env node
// The agent-canvas command line. For now it has one command:
//
//   agent-canvas mcp [--port N] [--outline]
//
// It speaks MCP on stdin and stdout, so only protocol may go to stdout; the
// canvas window's address and any logs go to stderr.

import { readFileSync } from "node:fs";
import { runMcp } from "../server/index.js";

const USAGE = `Usage: agent-canvas mcp [--port <number>] [--outline]

Starts an MCP server on stdin and stdout, and a canvas window for the canvases it
shows on 127.0.0.1 (its address is printed to stderr).

  --port <number>  Serve the canvas window on this port instead of a free one.
  --outline        Offer the show tool with a short schema, for a client
                   whose model struggles with the full one.`;

const [command, ...rest] = process.argv.slice(2);
if (command !== "mcp") {
  process.stderr.write(`${USAGE}\n`);
  process.exit(command === undefined || command === "--help" || command === "-h" ? 0 : 2);
}

const portAt = rest.indexOf("--port");
const port = portAt === -1 ? 0 : Number(rest[portAt + 1]);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  process.stderr.write(`--port needs a number from 0 to 65535\n\n${USAGE}\n`);
  process.exit(2);
}

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
await runMcp({
  input: process.stdin,
  output: process.stdout,
  log: (line) => process.stderr.write(`${line}\n`),
  port,
  outline: rest.includes("--outline"),
  version,
});
