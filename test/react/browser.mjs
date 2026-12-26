// The React component in a real browser: React 18 from node_modules, the
// component from this repository, no bundler. Run by `npm run shots`, and
// alone with `node test/react/browser.mjs`.
//
// It checks that the component draws, follows a change of theme, raises
// onChoice on a click, takes new, replaced and shorter messages, shows a
// settled choice, and fits a 360 px container without scrolling sideways.

import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { startServer } from "../../gallery/serve.mjs";

const BROWSER = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

/**
 * @param {import("playwright-core").Browser} browser
 * @param {string} origin The gallery server's address.
 * @param {string[]} failures Where a failed check is written down.
 * @returns {Promise<number>} How many checks ran.
 */
export async function reactChecks(browser, origin, failures) {
  let ran = 0;
  const expect = (/** @type {boolean} */ ok, /** @type {string} */ what) => {
    ran += 1;
    if (!ok) failures.push(`react: ${what}`);
  };
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on("pageerror", (e) => failures.push(`react: script error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && failures.push(`react: console error: ${m.text()}`));
  await page.addInitScript("window.q = (s) => document.querySelector('agent-canvas').shadowRoot.querySelector(s);");
  await page.goto(`${origin}/test/react/page.html`);
  await page.waitForSelector("html[data-ready]");
  const settle = () => page.waitForTimeout(120);
  const run = (/** @type {string} */ code) => page.evaluate(code);

  // It draws, from an `answer`, with the class and the ref the host gave.
  await page.waitForSelector("agent-canvas .callout, agent-canvas");
  expect(await run("!!q('.callout') && !!q('input[type=radio]')"), "the answer is drawn (a callout and a decision)");
  expect(await run("document.querySelector('agent-canvas').classList.contains('from-react')"), "className reaches the element");
  expect(await run("window.__ref.current === document.querySelector('agent-canvas')"), "the forwarded ref is the element");
  expect(await run("document.querySelectorAll('agent-canvas').length === 1"), "one element, not one per render");

  // It follows a change of theme.
  const callout = () => run("getComputedStyle(q('.callout')).backgroundColor");
  const light = await callout();
  await run("window.__app.setTheme('dark')");
  await settle();
  const dark = await callout();
  expect(dark !== light && (await run("document.querySelector('agent-canvas').getAttribute('theme')")) === "dark", `the theme changes (${light} then ${dark})`);

  // It fits a 360 px container with no sideways scrolling, in a wide window.
  expect(await run("document.querySelector('agent-canvas').offsetWidth === 360"), "the canvas is as wide as its 360 px container");
  expect(await run("document.querySelector('agent-canvas').scrollWidth <= document.querySelector('agent-canvas').clientWidth + 1"), "the canvas does not scroll sideways");
  expect(await run("document.documentElement.scrollWidth <= window.innerWidth"), "the page does not scroll sideways");
  await page.setViewportSize({ width: 360, height: 900 });
  await settle();
  expect(await run("document.documentElement.scrollWidth <= window.innerWidth"), "a 360 px window does not scroll sideways");
  await page.setViewportSize({ width: 1200, height: 900 });

  // A click raises onChoice with the event's detail.
  await page.locator("agent-canvas button", { hasText: "Choose this" }).click();
  const choices = await run("window.__choices");
  expect(choices.length === 1 && choices[0].name === "decide" && choices[0].context.choice === "pg" && choices[0].surfaceId === "answer", `a click calls onChoice (got ${JSON.stringify(choices)})`);
  expect(!(await run("!!q('button')")), "the chosen block is settled");

  // Messages: new ones are added, a replaced or shorter list starts again.
  await run("window.__app.setMessages([window.__messages.created, window.__messages.one])");
  await settle();
  expect((await run("document.querySelector('agent-canvas').toText()")).includes("first answer"), "messages are drawn");
  await run("window.__app.setMessages([window.__messages.created, window.__messages.one, { ...window.__messages.two, updateComponents: { ...window.__messages.two.updateComponents, surfaceId: 's' } }])");
  await settle();
  const grown = await run("document.querySelector('agent-canvas').toText()");
  expect(grown.includes("second answer") && !grown.includes("first answer"), "a longer list adds the new message to the same surface");
  await run("window.__app.setMessages([window.__messages.created])");
  await settle();
  expect(!(await run("document.querySelector('agent-canvas').toText()")).includes("answer"), "a shorter list clears the old drawing");
  expect((await run("document.querySelectorAll('agent-canvas').length")) === 1, "the element is kept when the list is reset");

  // A settled choice is shown as made, without an event.
  await run("window.__app.setMessages(null); window.__app.setSettled({ decision_1: 'sqlite' })");
  await settle();
  expect((await run("window.__choices.length")) === 1 && !(await run("!!q('button')")), "settled shows a choice and raises no event");

  // None of these with a note raises onChoice with the new shape; a settled prop takes the same shape.
  await run("window.__app.setSettled(undefined); window.__app.setMessages([window.__messages.created])");
  await settle();
  await run("window.__app.setMessages(null)");
  await settle();
  await page.locator("agent-canvas input.note-input").fill("  Neither, thanks.  ");
  await page.locator("agent-canvas button", { hasText: "None of these" }).click();
  const declined = (await run("window.__choices")).at(-1);
  expect(
    (await run("window.__choices.length")) === 2 && declined.name === "decide" && declined.context.choice === null && declined.context.declined === true && declined.context.note === "Neither, thanks.",
    `None of these with a note calls onChoice (got ${JSON.stringify(declined)})`,
  );
  expect((await run("document.querySelector('agent-canvas').toText()")).length > 0 && !(await run("!!q('button')")), "the declined block is settled");
  await run("window.__app.setMessages([window.__messages.created])");
  await settle();
  await run("window.__app.setMessages(null); window.__app.setSettled({ decision_1: { choice: null, declined: true, note: 'Not now.' } })");
  await settle();
  expect(
    (await run("window.__choices.length")) === 2 && (await run("q('.verdict').textContent")).includes("None of these") && (await run("q('.settled-note').textContent")).includes("Not now."),
    "a settled prop with a decline and a note shows both, with no event",
  );

  await page.close();
  return ran;
}

// Run by itself.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await startServer();
  const browser = await chromium.launch({ executablePath: BROWSER });
  /** @type {string[]} */
  const failures = [];
  try {
    const ran = await reactChecks(browser, `http://127.0.0.1:${server.port}`, failures);
    console.log(`${ran} React checks run`);
  } finally {
    await browser.close();
    await server.close();
  }
  for (const f of failures) console.log(`  ${f}`);
  process.exitCode = failures.length > 0 ? 1 : 0;
}
