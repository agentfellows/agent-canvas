// What every page of the guide shares: the navigation, the light and dark
// switch, a box for code, and a helper that draws a live canvas with the
// real renderer. All paths are relative, so the folder works under any
// address, such as https://agentfellows.dev/canvas/.

import "./renderer/canvas.js"; // defines <agent-canvas>
import { flatten } from "./kit/flatten.js";
import { toText } from "./renderer/text.js";

export { flatten, toText };

const PAGES = [
  ["index.html", "Overview"],
  ["get-started.html", "Get started"],
  ["blocks.html", "The blocks"],
  ["choices.html", "Choices"],
  ["kit.html", "The agent kit"],
  ["themes.html", "Themes"],
  ["agentfellows.html", "With AgentFellows"],
  ["mcp.html", "MCP server"],
];

const root = document.documentElement;

/** The site's colour scheme: what the visitor picked last, else dark. */
function currentTheme() {
  return root.dataset.theme === "light" ? "light" : "dark";
}

/** Canvases follow the switch unless a page pins one with data-theme-fixed. */
function applyTheme(theme) {
  root.dataset.theme = theme;
  for (const canvas of document.querySelectorAll("agent-canvas:not([data-theme-fixed])")) canvas.setAttribute("theme", theme);
}

let saved = null;
try {
  saved = localStorage.getItem("guide-theme");
} catch {
  // Storage can be blocked; the default is fine.
}
root.dataset.theme = saved === "light" ? "light" : "dark";

const here = location.pathname.split("/").pop() || "index.html";

const top = document.createElement("header");
top.className = "top";
top.innerHTML = `<a class="brand" href="index.html">agent-canvas</a>
  <div class="top-links"><a href="https://github.com/agentfellows/agent-canvas">GitHub</a><button class="switch" type="button"></button></div>`;
const button = top.querySelector("button");
const label = () => {
  button.textContent = currentTheme() === "dark" ? "Light mode" : "Dark mode";
};
label();
button.addEventListener("click", () => {
  const next = currentTheme() === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("guide-theme", next);
  } catch {
    // Not remembered; still switches.
  }
  applyTheme(next);
  label();
});

const nav = document.createElement("nav");
nav.className = "side";
nav.setAttribute("aria-label", "Guide");
const list = document.createElement("ul");
for (const [href, name] of PAGES) {
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.href = href;
  a.textContent = name;
  if (href === here) a.setAttribute("aria-current", "page");
  li.append(a);
  list.append(li);
}
nav.append(list);

const main = document.querySelector("main");
const layout = document.createElement("div");
layout.className = "layout";
main.replaceWith(layout);
layout.append(nav, main);
document.body.prepend(top);
const foot = document.createElement("footer");
foot.innerHTML = `agent-canvas is open source under the Apache 2.0 licence. <a href="https://github.com/agentfellows/agent-canvas">Source on GitHub</a>.`;
document.body.append(foot);

// <script type="text/x-code"> holds code exactly as written, so it needs no
// escaping of angle brackets (write <\/script> for a closing script tag);
// it becomes a <pre> here.
for (const script of document.querySelectorAll('script[type="text/x-code"]')) {
  const pre = document.createElement("pre");
  const code = document.createElement("code");
  code.textContent = script.textContent.replaceAll("<\\/script>", "</script>").replace(/^\n/, "").replace(/\s+$/, "");
  pre.append(code);
  script.replaceWith(pre);
}

/**
 * Draws a live canvas into `container`.
 * @param {Element} container
 * @param {{ show?: object, messages?: object[], theme?: string, settle?: [string, any][] }} what
 * @returns {{ canvas: any, messages: object[] }}
 */
export function draw(container, { show, messages, theme, settle = [] }) {
  const canvas = document.createElement("agent-canvas");
  if (theme) {
    canvas.setAttribute("theme", theme);
    canvas.dataset.themeFixed = "";
  } else {
    canvas.setAttribute("theme", currentTheme());
  }
  container.append(canvas);
  const all = messages ?? flatten(show);
  for (const message of all) canvas.receive(message);
  for (const [id, context] of settle) canvas.settle(id, context);
  return { canvas, messages: all };
}

/** Marks the page as drawn, for the site check. */
export function ready() {
  document.documentElement.dataset.ready = "";
}
