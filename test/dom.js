// A small DOM for the tests, made by linkedom (a dev dependency only): just
// enough of a browser to build the renderer's elements and read them back.
// Import this file before anything from renderer/ that draws.

import { parseHTML } from "linkedom";

const window = parseHTML("<!doctype html><html><head></head><body></body></html>");
const globals = /** @type {any} */ (globalThis);
globals.window = window;
globals.document = window.document;
globals.HTMLElement = window.HTMLElement;
globals.customElements = window.customElements;
globals.CustomEvent = window.CustomEvent;
globals.Event = window.Event;
globals.Node = window.Node;
globals.KeyboardEvent = window.KeyboardEvent;

/**
 * A fresh `<agent-canvas>` in the test document, with its messages received.
 * @param {unknown[]} messages
 * @param {Record<string, string>} [attributes]
 * @returns {Promise<any>}
 */
export async function canvasWith(messages, attributes = {}) {
  await import("../renderer/canvas.js"); // defines the element, once
  const canvas = /** @type {any} */ (document.createElement("agent-canvas"));
  for (const [name, value] of Object.entries(attributes)) canvas.setAttribute(name, value);
  document.body.append(canvas);
  for (const message of messages) canvas.receive(message);
  return canvas;
}

/**
 * All the elements in a canvas's shadow tree that match a selector.
 * @param {any} canvas
 * @param {string} selector
 * @returns {any[]}
 */
export function all(canvas, selector) {
  return [...canvas.shadowRoot.querySelectorAll(selector)];
}

/** The visible text of a canvas's shadow tree. @param {any} canvas */
export function textOf(canvas) {
  // linkedom gives a shadow root no textContent of its own, so join its children's.
  // The <style> element holds our own CSS where this DOM has no constructed stylesheets.
  return [...canvas.shadowRoot.childNodes].filter((n) => n.localName !== "style").map((n) => n.textContent ?? "").join("");
}
