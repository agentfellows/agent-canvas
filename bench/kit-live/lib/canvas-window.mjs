// What the live check does with the canvas window: open it in a headless browser
// (so a screenshot is the real page), and answer a question the way a person
// would, by posting a choice to its endpoint with the token.

import { chromium } from "playwright-core";

const BROWSER = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

/**
 * Opens the canvas window's page at 1,200 pixels wide and keeps it open, so a
 * picture can be taken even after the server has stopped.
 * @param {string} url
 */
export async function openCanvasWindow(url) {
  const browser = await chromium.launch({ executablePath: BROWSER });
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.goto(url);
  await page.waitForSelector("body[data-connected=yes]", { timeout: 10_000 });
  return {
    /** A full-page picture of whatever the page shows now. @param {string} path */
    async shoot(path) {
      await page.waitForTimeout(600); // the renderer's small entrance animation
      await page.screenshot({ path, fullPage: true });
    },
    close: () => browser.close(),
  };
}

/**
 * Answers the question of a surface through the canvas window's endpoint, as the
 * page does when a person presses "Choose this".
 * @param {string} windowUrl
 * @param {{ name: "decide" | "confirm", surfaceId: string, componentId: string, choice: string }} answer
 * @returns {Promise<number>} The HTTP status.
 */
export async function postChoice(windowUrl, { name, surfaceId, componentId, choice }) {
  const response = await fetch(`${windowUrl}choice`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: new URL(windowUrl).origin },
    body: JSON.stringify({ name, surfaceId, sourceComponentId: componentId, context: { choice } }),
  });
  return response.status;
}

/**
 * What the "person" answers, by task. The database task takes the
 * recommendation. The release task goes against it: the agent recommends
 * stopping (an untested screen and a migration that cannot be undone), so the
 * person goes ahead, and the agent must receive "you recommended Stop".
 * @param {string} task
 * @param {any} block The Decision or Confirm block as the agent wrote it.
 * @returns {string} The choice.
 */
export function pickChoice(task, block) {
  if (block.component === "Confirm") return block.recommended === "stop" ? "proceed" : "stop";
  if (task === "database") return block.recommended;
  const other = block.options.find((/** @type {any} */ o) => o.id !== block.recommended);
  return (other ?? block.options[0]).id;
}
