// The canvas window page's script: receives the agent's surfaces from the server
// as they are shown, hands them to the renderer, and posts the person's
// choices back. It never builds markup from anything the agent wrote; the
// renderer sets every string as text.

import "./renderer/canvas.js"; // defines <agent-canvas>

const canvas = /** @type {any} */ (document.querySelector("agent-canvas"));
const empty = /** @type {HTMLElement} */ (document.querySelector("#empty"));
const status = /** @type {HTMLElement} */ (document.querySelector("#status"));
const themeSelect = /** @type {HTMLSelectElement} */ (document.querySelector("#theme"));

// The address is `/<token>/`, so these relative addresses carry the token.
const events = new EventSource("events");

events.addEventListener("surface", (event) => {
  const { messages } = JSON.parse(/** @type {MessageEvent} */ (event).data);
  empty.hidden = true;
  for (const message of messages) canvas.receive(message);
  window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
});

// A choice made here or in another tab: show the block as settled.
events.addEventListener("settled", (event) => {
  const { surfaceId, componentId, context } = JSON.parse(/** @type {MessageEvent} */ (event).data);
  canvas.settle(componentId, context, surfaceId);
});

events.addEventListener("open", () => {
  document.body.dataset.connected = "yes";
  status.textContent = "";
});
events.addEventListener("error", () => {
  document.body.dataset.connected = "no";
  status.textContent = "Lost the connection to agent-canvas. It may have stopped.";
});

canvas.addEventListener("canvas-action", async (/** @type {CustomEvent} */ event) => {
  try {
    const response = await fetch("choice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(event.detail) });
    if (!response.ok) status.textContent = `The choice could not be sent: ${(await response.json()).error ?? response.status}`;
    else status.textContent = "";
  } catch {
    status.textContent = "The choice could not be sent. agent-canvas may have stopped.";
  }
});

themeSelect.value = localStorage.getItem("agent-canvas-theme") ?? "dark";
applyTheme();
themeSelect.addEventListener("change", () => {
  localStorage.setItem("agent-canvas-theme", themeSelect.value);
  applyTheme();
});

function applyTheme() {
  canvas.setAttribute("theme", themeSelect.value);
  document.body.dataset.page = themeSelect.value === "light" ? "light" : "dark";
}
