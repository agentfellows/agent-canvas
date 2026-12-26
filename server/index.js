// `agent-canvas mcp`: the MCP server and its canvas window, joined.

import { instructions, mcpAwaitChoiceTool, mcpShowTool } from "../kit/index.js";
import { createMcpServer } from "./mcp.js";
import { Session } from "./session.js";
import { startCanvasWindow } from "./canvas-window.js";

/**
 * Runs the server until the client closes its end of the pipe.
 * @param {{ input: NodeJS.ReadableStream, output: NodeJS.WritableStream, log: (line: string) => void, port?: number, outline?: boolean, version?: string }} options
 *   `log` is where a person's messages go (stderr); `output` carries nothing but protocol.
 * @returns {Promise<void>}
 */
export async function runMcp({ input, output, log, port = 0, outline = false, version = "0.0.0" }) {
  /** @type {string | undefined} */
  let address;
  const session = new Session({ windowUrl: () => address });

  try {
    const canvasWindow = await startCanvasWindow(session, { port });
    address = canvasWindow.url;
    log(`agent-canvas canvas window: ${canvasWindow.url}`);
    await serve(canvasWindow.close);
  } catch (error) {
    // Without a canvas window the tools still work, and say so.
    log(`agent-canvas canvas window could not start (${error instanceof Error ? error.message : error}); going on without it`);
    await serve(async () => {});
  }

  /** @param {() => Promise<void>} closeCanvasWindow */
  async function serve(closeCanvasWindow) {
    const server = createMcpServer({
      name: "agent-canvas",
      version,
      instructions: instructions(),
      log,
      tools: [
        { definition: mcpShowTool({ outline }), call: (args) => session.show(args) },
        { definition: mcpAwaitChoiceTool(), call: (args, { signal }) => session.awaitChoice(args, signal) },
      ],
    });
    await server.run(input, output);
    session.close();
    await closeCanvasWindow();
  }
}
