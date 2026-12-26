// A small MCP server over stdio, written by hand (protocol 2025-06-18).
//
// Why by hand: the whole of what we need is four requests (`initialize`,
// `tools/list`, `tools/call`, `ping`) and one notification, in JSON-RPC 2.0
// with one JSON message per line. That is about a hundred lines, and it
// keeps the package free of the official SDK and its dependencies. If a
// later version needs resources, prompts or streaming HTTP, the SDK is the
// better road, and the tool handlers here would move over unchanged.
//
// Nothing but protocol goes to the output stream. Anything a person should
// read goes to stderr.

import { createInterface } from "node:readline";

export const PROTOCOL_VERSION = "2025-06-18";

/** JSON-RPC's error codes. */
const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

/**
 * What a tool answers with: text for the model, and whether it failed.
 * @typedef {{ text: string, isError?: boolean }} ToolOutput
 */

/**
 * @typedef {object} Tool
 * @property {{ name: string, description: string, inputSchema: object, title?: string }} definition
 * @property {(args: any, context: { signal: AbortSignal }) => Promise<ToolOutput> | ToolOutput} call
 */

/**
 * @param {{ name: string, version: string, instructions: string, tools: Tool[], log?: (line: string) => void }} options
 * @returns {{ handle: (message: unknown) => Promise<object | null>, run: (input: NodeJS.ReadableStream, output: NodeJS.WritableStream) => Promise<void> }}
 */
export function createMcpServer({ name, version, instructions, tools, log = () => {} }) {
  /** Requests still being answered, so a cancellation can reach them. @type {Map<string | number, AbortController>} */
  const running = new Map();

  /** @param {string | number | null} id @param {number} code @param {string} message */
  const failure = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

  /**
   * Answers one JSON-RPC message. Notifications (no `id`) get no answer.
   * @param {any} message
   * @returns {Promise<object | null>}
   */
  async function handle(message) {
    if (message === null || typeof message !== "object" || Array.isArray(message) || message.jsonrpc !== "2.0") {
      return failure(null, INVALID_REQUEST, "Each message must be one JSON-RPC 2.0 object.");
    }
    const { id, method, params } = message;
    const isRequest = id !== undefined && id !== null && typeof method === "string";

    if (typeof method !== "string") return null; // a response from the client; we send no requests
    if (!isRequest) {
      if (method === "notifications/cancelled") running.get(params?.requestId)?.abort();
      return null; // `notifications/initialized` and others need no action
    }

    try {
      switch (method) {
        case "initialize":
          return {
            jsonrpc: "2.0",
            id,
            result: {
              // Only one version is spoken. A client that asked for another is
              // told this one and decides for itself whether to go on.
              protocolVersion: PROTOCOL_VERSION,
              capabilities: { tools: { listChanged: false } },
              serverInfo: { name, version },
              instructions,
            },
          };
        case "ping":
          return { jsonrpc: "2.0", id, result: {} };
        case "tools/list":
          return { jsonrpc: "2.0", id, result: { tools: tools.map((t) => t.definition) } };
        case "tools/call": {
          const tool = tools.find((t) => t.definition.name === params?.name);
          if (!tool) return failure(id, INVALID_PARAMS, `Unknown tool: ${JSON.stringify(params?.name)}`);
          const controller = new AbortController();
          running.set(id, controller);
          try {
            const out = await tool.call(params.arguments ?? {}, { signal: controller.signal });
            return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: out.text }], isError: out.isError === true } };
          } catch (error) {
            // A tool that throws is a failed call the model can read about,
            // not a broken protocol.
            log(`tool ${tool.definition.name} failed: ${error instanceof Error ? error.message : error}`);
            return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: `The tool failed: ${error instanceof Error ? error.message : error}` }], isError: true } };
          } finally {
            running.delete(id);
          }
        }
        default:
          return failure(id, METHOD_NOT_FOUND, `Method not found: ${method}`);
      }
    } catch (error) {
      return failure(id, INTERNAL_ERROR, error instanceof Error ? error.message : String(error));
    }
  }

  /**
   * Reads lines from `input` until it ends, answering each on `output`.
   * Requests are answered as they finish, so a tool that waits (such as
   * `await_choice`) does not hold up the others.
   * @param {NodeJS.ReadableStream} input
   * @param {NodeJS.WritableStream} output
   */
  async function run(input, output) {
    /** @type {Promise<void>[]} */
    const pending = [];
    const send = (/** @type {object} */ message) => output.write(`${JSON.stringify(message)}\n`);
    for await (const line of createInterface({ input })) {
      if (line.trim() === "") continue;
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        send(failure(null, PARSE_ERROR, "That line is not valid JSON."));
        continue;
      }
      pending.push(
        handle(message).then((reply) => {
          if (reply) send(reply);
        }),
      );
    }
    // The client closed the pipe: stop waiting tools, then let answers finish.
    for (const controller of running.values()) controller.abort();
    await Promise.all(pending);
  }

  return { handle, run };
}
