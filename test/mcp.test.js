// @ts-nocheck  These tests poke at deliberately wrong inputs and loosely typed replies, so TypeScript's checks would only get in the way.
// The MCP server end to end: spawn `agent-canvas mcp`, talk to it over
// stdio as a client would, and reach its canvas window over HTTP as a browser would.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { request } from "node:http";
import { createInterface } from "node:readline";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const bin = fileURLToPath(new URL("../bin/agent-canvas.js", import.meta.url));

/** A minimal MCP client over a child process. */
class Client {
  constructor(args = []) {
    this.child = spawn(process.execPath, [bin, "mcp", ...args], { stdio: ["pipe", "pipe", "pipe"] });
    this.nextId = 1;
    /** @type {Map<number, (message: any) => void>} */
    this.waiting = new Map();
    /** Every line the server wrote to stdout, parsed: all must be JSON-RPC. */
    this.stdout = [];
    this.stderr = "";
    this.canvasWindow = new Promise((resolve) => {
      this.child.stderr.setEncoding("utf8");
      this.child.stderr.on("data", (chunk) => {
        this.stderr += chunk;
        const match = this.stderr.match(/canvas window: (http:\/\/127\.0\.0\.1:\d+\/[\w-]+\/)/);
        if (match) resolve(match[1]);
      });
    });
    createInterface({ input: this.child.stdout }).on("line", (line) => {
      const message = JSON.parse(line); // throws, and fails the test, if stdout holds anything but JSON
      this.stdout.push(message);
      this.waiting.get(message.id)?.(message);
    });
    this.exited = new Promise((resolve) => this.child.on("exit", (code) => resolve(code)));
  }

  /** Sends a request and gives its answer; `start` alone gives the promise without waiting. */
  request(method, params) {
    const id = this.nextId++;
    const answer = new Promise((resolve) => this.waiting.set(id, resolve));
    this.child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    return answer;
  }

  notify(method, params) {
    this.child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method, params })}\n`);
  }

  async call(name, args) {
    const reply = await this.request("tools/call", { name, arguments: args });
    return reply.result;
  }

  async initialize() {
    const reply = await this.request("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } });
    this.notify("notifications/initialized");
    return reply.result;
  }

  async close() {
    this.child.stdin.end();
    return this.exited;
  }
}

/** One HTTP request, with control over the Host header, which fetch does not give. */
function http(url, { method = "GET", headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(url, { method, headers }, (res) => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (text += c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on("error", reject);
    req.end(body);
  });
}

const decision = () => ({
  component: "Decision",
  question: "Which database should we use?",
  options: [
    { id: "pg", title: "Postgres" },
    { id: "sqlite", title: "SQLite" },
  ],
  recommended: "pg",
  why: "You already run it.",
});
const choose = (surfaceId, choice, componentId = "root") =>
  JSON.stringify({ name: "decide", surfaceId, sourceComponentId: componentId, context: { choice } });

let client;
let windowUrl;

before(async () => {
  client = new Client();
  windowUrl = await client.canvasWindow;
});

after(async () => {
  assert.equal(await client.close(), 0, "the server ends when the client closes its input");
  // Everything on stdout was protocol (the reader above would have thrown otherwise).
  assert.ok(client.stdout.length > 5);
  assert.ok(client.stdout.every((m) => m.jsonrpc === "2.0"));
});

test("initialize names the protocol version, the tools' capability and the catalog's instructions", async () => {
  const result = await client.initialize();
  assert.equal(result.protocolVersion, "2025-06-18");
  assert.equal(result.serverInfo.name, "agent-canvas");
  assert.deepEqual(Object.keys(result.capabilities), ["tools"]);
  assert.match(result.instructions, /### Decision/);
  assert.match(result.instructions, /await_choice/);
});

test("the canvas window's address is printed to stderr and is on 127.0.0.1 with a token", () => {
  assert.match(windowUrl, /^http:\/\/127\.0\.0\.1:\d+\/[A-Za-z0-9_-]{32}\/$/);
  assert.match(client.stderr, /agent-canvas canvas window: http/);
});

test("ping, an unknown method, a bad line and a bad request get the right answers", async () => {
  assert.deepEqual((await client.request("ping")).result, {});
  assert.equal((await client.request("resources/list")).error.code, -32601);
  assert.equal((await client.request("tools/call", { name: "nope", arguments: {} })).error.code, -32602);
  const before = client.stdout.length;
  client.child.stdin.write("this is not json\n");
  client.child.stdin.write(`${JSON.stringify([{ jsonrpc: "2.0", id: 1, method: "ping" }])}\n`);
  await new Promise((resolve) => setTimeout(resolve, 200));
  const replies = client.stdout.slice(before);
  assert.equal(replies[0].error.code, -32700);
  assert.equal(replies[1].error.code, -32600);
});

test("tools/list offers show and await_choice, with the catalog's schema", async () => {
  const { tools } = (await client.request("tools/list")).result;
  assert.deepEqual(tools.map((t) => t.name), ["show", "await_choice"]);
  assert.ok(tools[0].inputSchema.$defs.Decision);
  assert.match(tools[0].description, /decision/i);
});

test("show: two bad calls in a row repair, then fall back; a good one resets", async () => {
  const broken = { blocks: [{ component: "Callout", tone: "loud", title: "Heads up", text: "It cannot be undone." }] };

  const first = await client.call("show", broken);
  assert.equal(first.isError, true);
  assert.match(first.content[0].text, /nothing was shown/);
  assert.match(first.content[0].text, /blocks\[0\] \(Callout\)\.tone: must be one of/);

  const second = await client.call("show", broken);
  assert.equal(second.isError, false);
  assert.match(second.content[0].text, /plain text instead \(surface canvas-1\)/);
  assert.match(second.content[0].text, /Heads up\. It cannot be undone\./);
  // The first successful or fallback result carries the canvas window's address.
  assert.ok(second.content[0].text.includes(windowUrl));

  const good = await client.call("show", { blocks: [{ component: "Callout", tone: "info", text: "All good." }] });
  assert.equal(good.isError, false);
  assert.match(good.content[0].text, /Shown to the person on the canvas as canvas-2\./);
  assert.match(good.content[0].text, /All good\./);
  assert.ok(!good.content[0].text.includes(windowUrl), "the address is given once");

  // After a repair that works, the count starts again.
  assert.equal((await client.call("show", broken)).isError, true);
  assert.equal((await client.call("show", { blocks: [{ component: "Text", text: "Fixed." }] })).isError, false);
  assert.equal((await client.call("show", broken)).isError, true, "a new failure is a first failure again");
  assert.equal((await client.call("show", { blocks: [{ component: "Text", text: "Fixed again." }] })).isError, false);
});

test("the canvas window: the page, the renderer and a refused request", async () => {
  const page = await http(windowUrl);
  assert.equal(page.status, 200);
  assert.match(page.headers["content-type"], /text\/html/);
  assert.match(page.headers["content-security-policy"], /default-src 'none'/);
  assert.match(page.text, /<agent-canvas/);

  assert.equal((await http(`${windowUrl}canvas-window.js`)).status, 200);
  assert.equal((await http(`${windowUrl}renderer/canvas.js`)).status, 200);
  assert.equal((await http(`${windowUrl}renderer/blocks/choice.js`)).status, 200);
  // Nothing else on disk.
  for (const path of ["package.json", "renderer/shots.mjs", "renderer/sheets/", "server/session.js", "kit/check.js", "catalog/show.json", "../package.json", "%2e%2e/package.json", "renderer/../package.json", ".git/config", "node_modules/ajv/package.json"]) {
    const response = await http(`${windowUrl}${path}`);
    assert.equal(response.status, 404, path);
  }
});

test("the canvas window refuses a request without the token, with a wrong one, a foreign Origin or a foreign Host", async () => {
  const origin = new URL(windowUrl).origin;
  const token = new URL(windowUrl).pathname;
  assert.equal((await http(`${origin}/`)).status, 404);
  assert.equal((await http(`${origin}/events`)).status, 404);
  assert.equal((await http(`${origin}/choice`, { method: "POST", headers: { "content-type": "application/json" }, body: choose("canvas-1", "pg") })).status, 404);
  assert.equal((await http(`${origin}/${"x".repeat(32)}/`)).status, 404);
  assert.equal((await http(`${origin}/${token.slice(1, -2)}/`)).status, 404, "a token that is almost right");

  const foreign = { origin: "http://evil.example" };
  assert.equal((await http(windowUrl, { headers: foreign })).status, 403);
  assert.equal((await http(`${windowUrl}events`, { headers: foreign })).status, 403);
  assert.equal((await http(`${windowUrl}choice`, { method: "POST", headers: { ...foreign, "content-type": "application/json" }, body: choose("canvas-2", "pg") })).status, 403);
  // Another port on the same machine is a foreign origin too.
  assert.equal((await http(windowUrl, { headers: { origin: "http://127.0.0.1:9" } })).status, 403);
  assert.equal((await http(windowUrl, { headers: { host: "evil.example" } })).status, 403);
  assert.equal((await http(windowUrl, { headers: { host: "evil.example:80", origin: origin } })).status, 403);
  // The server's own origin and name are accepted.
  assert.equal((await http(windowUrl, { headers: { origin } })).status, 200);
  assert.equal((await http(windowUrl, { headers: { host: `localhost:${new URL(windowUrl).port}` } })).status, 200);
  // And a refused request did not change anything: the choice endpoint wants JSON.
  assert.equal((await http(`${windowUrl}choice`, { method: "POST", headers: { "content-type": "text/plain" }, body: choose("canvas-2", "pg") })).status, 415);
});

test("the canvas window sends no CORS permission to anyone", async () => {
  const response = await http(windowUrl, { headers: { origin: new URL(windowUrl).origin } });
  assert.equal(response.headers["access-control-allow-origin"], undefined);
  const preflight = await http(`${windowUrl}choice`, { method: "OPTIONS", headers: { origin: "http://evil.example", "access-control-request-method": "POST" } });
  assert.equal(preflight.status, 403);
});

test("await_choice: waits, then returns the choice made through the canvas window", async () => {
  const shown = await client.call("show", { blocks: [decision()] });
  const surfaceId = shown.content[0].text.match(/as (canvas-\d+)\./)[1];
  assert.match(shown.content[0].text, new RegExp(`await_choice with surfaceId "${surfaceId}"`));

  const waiting = client.call("await_choice", { surfaceId });
  await new Promise((resolve) => setTimeout(resolve, 100));

  const events = await openEvents(windowUrl);
  assert.equal(events.at(0).event, "surface", "a canvas window that opens late is caught up");

  const posted = await http(`${windowUrl}choice`, { method: "POST", headers: { "content-type": "application/json", origin: new URL(windowUrl).origin }, body: choose(surfaceId, "sqlite") });
  assert.equal(posted.status, 200);

  const result = await waiting;
  assert.equal(result.isError, false);
  assert.equal(result.content[0].text, "You asked: Which database should we use? The person chose: SQLite [sqlite] (you recommended Postgres).");

  assert.ok(events.some((e) => e.event === "settled" && e.data.context.choice === "sqlite" && e.data.surfaceId === surfaceId));
  events.close();

  // It was told once; asking again says so, and the same question cannot be answered twice.
  assert.match((await client.call("await_choice", { surfaceId })).content[0].text, /already been answered/);
  assert.equal((await http(`${windowUrl}choice`, { method: "POST", headers: { "content-type": "application/json" }, body: choose(surfaceId, "pg") })).status, 409);
});

test("await_choice: None of these with a note reaches the agent, and the window is told", async () => {
  const shown = await client.call("show", { blocks: [decision()] });
  const surfaceId = shown.content[0].text.match(/as (canvas-\d+)\./)[1];
  const waiting = client.call("await_choice", { surfaceId });
  await new Promise((resolve) => setTimeout(resolve, 100));
  const events = await openEvents(windowUrl);
  const body = JSON.stringify({ name: "decide", surfaceId, sourceComponentId: "root", context: { choice: null, declined: true, note: "Both, please." } });
  const posted = await http(`${windowUrl}choice`, { method: "POST", headers: { "content-type": "application/json", origin: new URL(windowUrl).origin }, body });
  assert.equal(posted.status, 200);
  const result = await waiting;
  assert.equal(result.isError, false);
  assert.equal(result.content[0].text, 'You asked: Which database should we use? The person chose none of your options. Their note: "Both, please."');
  assert.ok(events.some((e) => e.event === "settled" && e.data.context.declined === true && e.data.context.choice === null && e.data.context.note === "Both, please."));
  events.close();
  assert.equal((await http(`${windowUrl}choice`, { method: "POST", headers: { "content-type": "application/json" }, body })).status, 409, "answered once");
});

test("await_choice: a context of the wrong shape is refused", async () => {
  const shown = await client.call("show", { blocks: [decision()] });
  const surfaceId = shown.content[0].text.match(/as (canvas-\d+)\./)[1];
  const body = JSON.stringify({ name: "decide", surfaceId, sourceComponentId: "root", context: { choice: "sqlite", declined: true } });
  const posted = await http(`${windowUrl}choice`, { method: "POST", headers: { "content-type": "application/json", origin: new URL(windowUrl).origin }, body });
  assert.equal(posted.status, 409);
});

test("await_choice: a choice made before the call is kept for it", async () => {
  const shown = await client.call("show", { blocks: [{ component: "Confirm", question: "Ship it now?", recommended: "stop" }] });
  const surfaceId = shown.content[0].text.match(/as (canvas-\d+)\./)[1];
  const posted = await http(`${windowUrl}choice`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "confirm", surfaceId, sourceComponentId: "root", context: { choice: "proceed" } }),
  });
  assert.equal(posted.status, 200);
  // No surfaceId: it means the latest surface with an unreported answer.
  const result = await client.call("await_choice", {});
  assert.equal(result.content[0].text, "You asked: Ship it now? The person chose: Go ahead [proceed] (you recommended Stop).");
});

test("await_choice: no answer in time says so, and is not an error", async () => {
  const shown = await client.call("show", { blocks: [decision()] });
  const surfaceId = shown.content[0].text.match(/as (canvas-\d+)\./)[1];
  const started = Date.now();
  const result = await client.call("await_choice", { surfaceId, timeoutSeconds: 1 });
  assert.ok(Date.now() - started >= 900);
  assert.equal(result.isError, false);
  assert.match(result.content[0].text, /^No choice yet: .* within 1 seconds\. The question is still on their canvas\./);
  // It can still be answered afterwards.
  const posted = await http(`${windowUrl}choice`, { method: "POST", headers: { "content-type": "application/json" }, body: choose(surfaceId, "pg") });
  assert.equal(posted.status, 200);
  assert.match((await client.call("await_choice", { surfaceId })).content[0].text, /Postgres \[pg\] \(your recommendation\)/);
});

test("await_choice: a bad surface, a surface with no question, and bad choices are clear errors", async () => {
  const none = await client.call("await_choice", { surfaceId: "canvas-99" });
  assert.equal(none.isError, true);
  assert.match(none.content[0].text, /There is no surface "canvas-99"\. The surfaces so far: canvas-1/);

  const text = await client.call("show", { blocks: [{ component: "Text", text: "Just words." }] });
  const surfaceId = text.content[0].text.match(/as (canvas-\d+)\./)[1];
  const noQuestion = await client.call("await_choice", { surfaceId });
  assert.equal(noQuestion.isError, true);
  assert.match(noQuestion.content[0].text, /asks no question/);

  const shown = await client.call("show", { blocks: [decision()] });
  const id = shown.content[0].text.match(/as (canvas-\d+)\./)[1];
  const post = (body) => http(`${windowUrl}choice`, { method: "POST", headers: { "content-type": "application/json" }, body });
  assert.equal((await post(choose(id, "mongo"))).status, 409);
  assert.equal((await post(choose(id, "pg", "nope"))).status, 409);
  assert.equal((await post(choose("canvas-99", "pg"))).status, 409);
  assert.equal((await post("not json")).status, 400);
  assert.equal((await post("null")).status, 400);
  assert.equal((await post(JSON.stringify({ x: "y".repeat(20000) }))).status, 413);
});

test("a call that is cancelled stops waiting", async () => {
  const shown = await client.call("show", { blocks: [decision()] });
  const surfaceId = shown.content[0].text.match(/as (canvas-\d+)\./)[1];
  const id = client.nextId;
  const waiting = client.call("await_choice", { surfaceId, timeoutSeconds: 600 });
  await new Promise((resolve) => setTimeout(resolve, 100));
  client.notify("notifications/cancelled", { requestId: id });
  const result = await waiting;
  assert.match(result.content[0].text, /cancelled/);
});

/** Opens the event stream like a page would, and collects its events until closed. */
async function openEvents(url) {
  const events = [];
  const controller = new AbortController();
  const response = await fetch(`${url}events`, { signal: controller.signal });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/event-stream/);
  (async () => {
    let buffer = "";
    try {
      for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
        buffer += chunk;
        let end;
        while ((end = buffer.indexOf("\n\n")) !== -1) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const event = block.match(/^event: (.+)$/m)?.[1];
          const data = block.match(/^data: (.+)$/m)?.[1];
          if (event && data) events.push({ event, data: JSON.parse(data) });
        }
      }
    } catch {}
  })();
  // Give the history a moment to arrive.
  await new Promise((resolve) => setTimeout(resolve, 150));
  events.close = () => controller.abort();
  return events;
}
