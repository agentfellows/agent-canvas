// A small MCP client over a child process: spawns `agent-canvas mcp`, sends
// JSON-RPC lines, reads the answers. Used by the local-model runner; the
// Claude Code runner lets Claude Code be the client.

import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const bin = fileURLToPath(new URL("../../../bin/agent-canvas.js", import.meta.url));

export class McpClient {
  /** @param {string[]} [args] extra arguments for `agent-canvas mcp` */
  constructor(args = []) {
    this.child = spawn(process.execPath, [bin, "mcp", ...args], { stdio: ["pipe", "pipe", "pipe"] });
    this.nextId = 1;
    /** @type {Map<number, (message: any) => void>} */
    this.waiting = new Map();
    this.stderr = "";
    /** Resolves with the canvas window's address once the server prints it. @type {Promise<string>} */
    this.windowUrl = new Promise((resolve) => {
      this.child.stderr.setEncoding("utf8");
      this.child.stderr.on("data", (chunk) => {
        this.stderr += chunk;
        const match = this.stderr.match(/canvas window: (http:\/\/127\.0\.0\.1:\d+\/[\w-]+\/)/);
        if (match) resolve(match[1]);
      });
    });
    createInterface({ input: this.child.stdout }).on("line", (line) => {
      const message = JSON.parse(line);
      this.waiting.get(message.id)?.(message);
    });
    this.exited = new Promise((resolve) => this.child.on("exit", resolve));
  }

  /** @param {string} method @param {any} [params] */
  request(method, params) {
    const id = this.nextId++;
    const answer = new Promise((resolve) => this.waiting.set(id, resolve));
    this.child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    return answer;
  }

  /** The handshake. Returns the initialize result (with the instructions). */
  async initialize() {
    const reply = /** @type {any} */ (await this.request("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "kit-live", version: "0" } }));
    this.child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
    return reply.result;
  }

  async listTools() {
    return /** @type {any} */ (await this.request("tools/list")).result.tools;
  }

  /** @param {string} name @param {any} args @returns {Promise<{ content: { text: string }[], isError: boolean }>} */
  async callTool(name, args) {
    return /** @type {any} */ (await this.request("tools/call", { name, arguments: args })).result;
  }

  async close() {
    this.child.stdin.end();
    await this.exited;
  }
}
