// A tiny static server for the gallery and the screenshot script. Browsers
// load ES modules only over http, not from a file, so the gallery needs one.
//
//   npm run gallery            then open http://localhost:4173/gallery/
//
// It serves the repository root, read only, and nothing else (node_modules
// stays closed, except React's browser builds for the React check).

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json", ".jsonl": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8", ".css": "text/css" };

/**
 * @param {number} [port] 0 picks a free one.
 * @returns {Promise<{ port: number, close: () => Promise<void> }>}
 */
export function startServer(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      let path = normalize(decodeURIComponent(url.pathname));
      if (path.endsWith("/")) path += "index.html";
      // Stay inside the repository, and out of node_modules and git. The one
      // exception is React's browser builds, which the React check loads.
      const reactBuild = /^\/node_modules\/react(-dom)?\/umd\/[\w.-]+\.js$/.test(path);
      if (path.includes("..") || (path.startsWith("/node_modules") && !reactBuild) || path.startsWith("/.git")) throw new Error("not served");
      const body = await readFile(join(root, path));
      res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const address = /** @type {import("node:net").AddressInfo} */ (server.address());
      resolve({ port: address.port, close: () => new Promise((done) => server.close(() => done())) });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port } = await startServer(4173);
  console.log(`gallery: http://localhost:${port}/gallery/   (Ctrl-C to stop)`);
}
