// The React component on a server: importing it and rendering it must touch
// no browser global (a Next.js server has none), and must give the bare tag.
// This file loads no DOM on purpose; node runs each test file on its own.

import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";

test("a server has no browser globals here, so the test means something", () => {
  for (const name of ["window", "document", "customElements", "HTMLElement", "CSSStyleSheet"]) {
    assert.equal(typeof (/** @type {any} */ (globalThis)[name]), "undefined", name);
  }
});

test("importing @agentfellows/canvas/react touches no browser global, and defines nothing", async () => {
  const { AgentCanvas, useAgentCanvas } = await import("@agentfellows/canvas/react");
  assert.equal(typeof useAgentCanvas, "function");
  assert.ok(AgentCanvas);
  assert.equal(typeof (/** @type {any} */ (globalThis).customElements), "undefined");
});

test("it renders the bare tag with its attributes, and none of the answer", async () => {
  const { AgentCanvas } = await import("@agentfellows/canvas/react");
  const messages = [{ version: "v1.0", createSurface: { surfaceId: "answer" } }];
  const html = renderToString(
    createElement(AgentCanvas, {
      messages,
      answer: { blocks: [{ component: "Text", text: "Drawn only in a browser" }] },
      theme: "light",
      className: "answer",
      style: { maxWidth: "100%" },
      onChoice: () => {},
      settled: { root: "pg" },
    }),
  );
  assert.match(html, /^<agent-canvas /);
  assert.match(html, /theme="light"/);
  assert.match(html, /class="answer"/);
  assert.match(html, /style="max-width:100%"/);
  assert.match(html, /><\/agent-canvas>$/);
  assert.ok(!html.includes("Drawn only in a browser"));
});

test("with no props it is just the tag", async () => {
  const { AgentCanvas } = await import("@agentfellows/canvas/react");
  assert.equal(renderToString(createElement(AgentCanvas)), "<agent-canvas></agent-canvas>");
});
