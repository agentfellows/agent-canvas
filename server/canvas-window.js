// The local canvas window: a small web page, served on this computer only, where
// the person sees the canvases the agent shows and answers their questions.
//
// What keeps it safe, since a web page in the same browser can try to reach
// any local server:
//
//   * It listens on 127.0.0.1 only, never on the network.
//   * Every address starts with a random token (`/<token>/...`), made when
//     the server starts and known only to the page's address. Another site
//     cannot guess it, so it cannot read the surfaces or post a choice.
//   * `Host` must name this server, which stops a rebinding attack (a hostile
//     name made to point at 127.0.0.1). A request that carries an `Origin`
//     must carry this server's own.
//   * Choices are posted as JSON, which a page on another site cannot send
//     without a permission this server never gives. It sends no CORS headers.
//   * It serves a fixed list of files: the page, its script and the
//     renderer's `.js` files. Nothing else on disk is reachable, whatever
//     the path says.
//   * Nothing an agent wrote reaches the page as markup. The page hands
//     A2UI messages to the renderer, which sets every string as text.

import { createServer } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ChoiceError } from "../kit/index.js";

const here = fileURLToPath(new URL(".", import.meta.url));
const rendererDir = join(here, "..", "renderer");

const MAX_BODY = 8 * 1024;

/**
 * The files the canvas window may serve, by the path after the token: the page, its
 * script, and every `.js` file of the renderer (not the screenshot script,
 * which is `.mjs`, nor the pictures). Listed once, when the server starts.
 * @returns {Map<string, { file: string, type: string }>}
 */
function servedFiles() {
  /** @type {Map<string, { file: string, type: string }>} */
  const files = new Map();
  files.set("", { file: join(here, "canvas-window", "index.html"), type: "text/html; charset=utf-8" });
  files.set("canvas-window.js", { file: join(here, "canvas-window", "canvas-window.js"), type: "text/javascript; charset=utf-8" });
  /** @param {string} dir */
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "shots" && entry.name !== "sheets") walk(path);
      } else if (entry.name.endsWith(".js")) {
        files.set(relative(join(here, ".."), path).split(sep).join("/"), { file: path, type: "text/javascript; charset=utf-8" });
      }
    }
  };
  walk(rendererDir);
  return files;
}

/**
 * Starts the canvas window.
 * @param {import("./session.js").Session} session
 * @param {{ port?: number, token?: string }} [options] `port` 0 (the default) picks a free one.
 * @returns {Promise<{ url: string, port: number, token: string, close: () => Promise<void> }>}
 */
export function startCanvasWindow(session, { port = 0, token = randomBytes(24).toString("base64url") } = {}) {
  const files = servedFiles();
  const tokenBytes = Buffer.from(token);
  /** @type {Set<import("node:http").ServerResponse>} */
  const streams = new Set();
  /** @type {string[]} */
  let hosts = [];

  /** Whether `candidate` is the token, compared in constant time. @param {string} candidate */
  const isToken = (candidate) => {
    const bytes = Buffer.from(candidate);
    return bytes.length === tokenBytes.length && timingSafeEqual(bytes, tokenBytes);
  };

  /**
   * @param {import("node:http").ServerResponse} res
   * @param {number} status @param {string} body @param {Record<string, string>} [headers]
   */
  const reply = (res, status, body, headers = {}) => {
    res.writeHead(status, {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      ...headers,
    });
    res.end(body);
  };

  const server = createServer((req, res) => {
    const host = req.headers.host ?? "";
    const origin = req.headers.origin;
    if (!hosts.includes(host)) return reply(res, 403, "wrong host");
    if (origin !== undefined && !hosts.some((h) => origin === `http://${h}`)) return reply(res, 403, "wrong origin");

    // /<token>/<rest>: anything else is "not found", wrong token included,
    // so the answer does not tell a guesser how close it was.
    /** @type {string} */
    let path;
    try {
      path = new URL(req.url ?? "/", "http://localhost").pathname;
    } catch {
      return reply(res, 400, "bad request");
    }
    const slash = path.indexOf("/", 1);
    if (!path.startsWith("/") || slash === -1 || !isToken(path.slice(1, slash))) return reply(res, 404, "not found");
    const rest = path.slice(slash + 1);

    if (rest === "events") return events(req, res);
    if (rest === "choice") return choice(req, res);

    const served = files.get(rest);
    if (!served || (req.method !== "GET" && req.method !== "HEAD")) return reply(res, served ? 405 : 404, served ? "method not allowed" : "not found");
    reply(res, 200, req.method === "HEAD" ? "" : readFileSync(served.file, "utf8"), {
      "content-type": served.type,
      // The page loads only its own scripts, draws only its own styles, and
      // can talk only to this server. No images, frames or other sites.
      "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    });
  });

  /** Server-sent events: one message per change, and the history first. */
  /** @param {import("node:http").IncomingMessage} req @param {import("node:http").ServerResponse} res */
  function events(req, res) {
    if (req.method !== "GET") return reply(res, 405, "method not allowed");
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive", "x-content-type-options": "nosniff" });
    // Without a first write the browser does not see the stream open until
    // something is shown, and the page would say it was not connected.
    res.write(": connected\n\n");
    const send = (/** @type {import("./session.js").WindowEvent} */ event) => {
      const { type, ...data } = event;
      res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    for (const event of session.history()) send(event);
    const stop = session.subscribe(send);
    // A comment line now and then keeps the connection from being dropped as idle.
    const beat = setInterval(() => res.write(": keep-alive\n\n"), 20_000);
    streams.add(res);
    req.on("close", () => {
      clearInterval(beat);
      stop();
      streams.delete(res);
    });
  }

  /** A person's choice, posted by the page. */
  /** @param {import("node:http").IncomingMessage} req @param {import("node:http").ServerResponse} res */
  function choice(req, res) {
    if (req.method !== "POST") return reply(res, 405, "method not allowed");
    if (!/^application\/json\b/i.test(req.headers["content-type"] ?? "")) return reply(res, 415, "send application/json");
    let body = "";
    let tooBig = false;
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > MAX_BODY && !tooBig) {
        tooBig = true;
        reply(res, 413, "too large");
        req.destroy();
      }
    });
    req.on("end", () => {
      if (tooBig) return;
      try {
        const action = JSON.parse(body);
        if (action === null || typeof action !== "object") throw new SyntaxError("not an object");
        session.submitChoice(action);
        reply(res, 200, JSON.stringify({ ok: true }), { "content-type": "application/json" });
      } catch (error) {
        // A choice that does not fit is the page's mistake or an old page's;
        // say what was wrong, plainly.
        const known = error instanceof ChoiceError;
        reply(res, known ? 409 : 400, JSON.stringify({ ok: false, error: known ? error.message : "That is not a choice." }), { "content-type": "application/json" });
      }
    });
  }

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const actual = /** @type {import("node:net").AddressInfo} */ (server.address()).port;
      hosts = [`127.0.0.1:${actual}`, `localhost:${actual}`];
      resolve({
        url: `http://127.0.0.1:${actual}/${token}/`,
        port: actual,
        token,
        close: () => {
          for (const res of streams) res.end();
          server.closeAllConnections();
          return new Promise((done) => server.close(() => done()));
        },
      });
    });
  });
}
