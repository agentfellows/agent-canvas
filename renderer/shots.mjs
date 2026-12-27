// Draws every gallery entry in the three themes at 360 and 1,200 pixels wide
// in a real browser, and fails if anything is wrong:
//
//   * the page scrolls sideways (also checked at 320 pixels),
//   * the browser logs an error or a script throws,
//   * a string an agent wrote was parsed as markup instead of shown as text.
//
// It saves each picture in renderer/shots/ (not committed) and builds contact
// sheets in renderer/sheets/ (committed): one per theme and width.
//
//   npm run shots
//   npm run shots -- --only example-decision      (just matching entries)
//   npm run shots -- --no-sheets
//   npm run shots -- --sheets-only                (from the last run's pictures)

import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { startServer } from "../gallery/serve.mjs";
import { reactChecks } from "../test/react/browser.mjs";
import { siteChecks } from "../test/site-check.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(here, "shots");
const SHEETS = join(here, "sheets");
const BROWSER = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const THEMES = ["dark", "light", "follow-page"];
const WIDTHS = [360, 1200];

const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : "";
const makeSheets = !args.includes("--no-sheets");
// Rebuild only the contact sheets, from the pictures already in renderer/shots/.
const sheetsOnly = args.includes("--sheets-only");

/** What the browser is asked, inside the page, about one drawn canvas. */
function inspectPage() {
  const problems = [];
  const root = document.querySelector("agent-canvas")?.shadowRoot;
  if (!root) return ["no canvas was drawn"];
  const scroll = document.documentElement.scrollWidth;
  if (scroll > window.innerWidth) problems.push(`the page scrolls sideways: ${scroll}px of content in ${window.innerWidth}px`);
  const host = document.querySelector("agent-canvas");
  if (host && host.scrollWidth > host.clientWidth + 1) problems.push(`the canvas is wider than itself: ${host.scrollWidth} > ${host.clientWidth}`);

  // Elements an agent's string must never become.
  const banned = "img,script,iframe,object,embed,link,video,audio,form,base,meta,b,i,u,h1,font,center,marquee,textarea,select,[src],[srcset],[formaction],[xlink\\:href]";
  for (const el of root.querySelectorAll(banned)) problems.push(`a <${el.localName}> exists, which no block makes`);
  // The only inputs are the options' radio buttons and the one note field of a decision or confirmation.
  for (const el of root.querySelectorAll("input")) {
    const ok = el.getAttribute("type") === "radio" || (el.getAttribute("type") === "text" && el.classList.contains("note-input"));
    if (!ok) problems.push("an input that is neither a radio button nor a note field");
  }
  for (const el of root.querySelectorAll("*")) {
    for (const attr of el.getAttributeNames()) if (attr.startsWith("on")) problems.push(`<${el.localName}> has the event attribute ${attr}`);
  }
  for (const a of root.querySelectorAll("a")) {
    const href = a.getAttribute("href") ?? "";
    if (!href.startsWith("https://")) problems.push(`a link goes to ${href}`);
    if (a.getAttribute("target") !== "_blank" || !/noopener/.test(a.rel) || !/noreferrer/.test(a.rel)) problems.push(`a link to ${href} lacks target and rel`);
  }
  if (/** @type {any} */ (window).__pwned) problems.push("an agent string ran code (window.__pwned is set)");

  // Every tag-shaped piece of an agent string must be in the page as text.
  const shown = root.textContent ?? "";
  for (const string of /** @type {any} */ (window).__strings ?? []) {
    for (const fragment of string.match(/<[a-zA-Z!/][^>]*>/g) ?? []) {
      if (!shown.includes(fragment)) problems.push(`the text ${JSON.stringify(fragment)} is not shown as written`);
    }
  }
  return problems;
}

if (sheetsOnly) {
  const entries = readdirSync(join(SHOTS, "light-360")).map((f) => f.replace(/\.png$/, ""));
  await buildSheets(entries);
  process.exit(0);
}

const server = await startServer();
const base = `http://127.0.0.1:${server.port}/gallery/index.html`;
const browser = await chromium.launch({ executablePath: BROWSER });
/** @type {string[]} */
const failures = [];
let drawn = 0;

/**
 * @param {import("playwright-core").Page} page
 * @param {number} width
 * @param {string} theme
 * @param {string} entry
 * @param {string | undefined} pageTone The page behind the canvas: light or dark.
 * @param {string} [save] A file to save the picture to.
 */
async function check(page, width, theme, entry, pageTone, save) {
  /** @type {string[]} */
  const logged = [];
  const onConsole = (m) => m.type() === "error" && logged.push(`console error: ${m.text()}`);
  const onError = (e) => logged.push(`script error: ${e.message}`);
  page.on("console", onConsole);
  page.on("pageerror", onError);
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${base}?entry=${encodeURIComponent(entry)}&theme=${theme}${pageTone ? `&page=${pageTone}` : ""}`);
  await page.waitForSelector("html[data-ready]");
  // Let the blocks finish fading in (a picture taken halfway looks washed out),
  // and let charts redraw at their real width after the first frame.
  await page.evaluate(
    "Promise.all(document.querySelector('agent-canvas').shadowRoot.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))",
  );
  await page.waitForTimeout(100);
  const problems = [...logged, ...(await page.evaluate(inspectPage))];
  if (save) await page.locator("main").screenshot({ path: save });
  page.off("console", onConsole);
  page.off("pageerror", onError);
  drawn += 1;
  for (const p of problems) failures.push(`${theme}${pageTone ? `/${pageTone} page` : ""} ${width}px ${entry}: ${p}`);
}

try {
  const first = await browser.newPage();
  await first.goto(`${base}?theme=light`);
  await first.waitForSelector("html[data-ready]");
  /** @type {string[]} */
  const all = await first.evaluate("window.__entries");
  await first.close();
  const entries = all.filter((id) => id.includes(only));
  console.log(`${entries.length} gallery entries`);

  rmSync(SHOTS, { recursive: true, force: true });
  const page = await browser.newPage();

  for (const theme of THEMES) {
    for (const width of WIDTHS) {
      const dir = join(SHOTS, `${theme}-${width}`);
      mkdirSync(dir, { recursive: true });
      for (const id of entries) await check(page, width, theme, id, undefined, join(dir, `${id}.png`));
    }
    // The narrowest phones: nothing may scroll sideways.
    for (const id of entries) await check(page, 320, theme, id, undefined);
  }
  // A page-following canvas on a dark page, which is where it differs most.
  for (const width of WIDTHS) {
    const dir = join(SHOTS, `follow-page-on-dark-${width}`);
    mkdirSync(dir, { recursive: true });
    for (const id of entries) await check(page, width, "follow-page", id, "dark", join(dir, `${id}.png`));
  }
  await page.close();

  await interactions(browser);
  drawn += await reactChecks(browser, `http://127.0.0.1:${server.port}`, failures);
  console.log("React component checks run");
  drawn += await siteChecks(browser, failures);
  console.log("Guide site checks run");

  if (makeSheets && only === "") await buildSheets(entries);
} finally {
  await browser.close();
  await server.close();
}

console.log(`${drawn} pages checked`);
if (failures.length > 0) {
  console.log(`\n${failures.length} problems:`);
  for (const f of failures.slice(0, 60)) console.log(`  ${f}`);
  if (failures.length > 60) console.log(`  ... and ${failures.length - 60} more`);
  process.exitCode = 1;
} else {
  console.log("no sideways scrolling, no errors, no agent string parsed as markup");
}

/**
 * Behaviour that only a real browser shows: events leaving the shadow root,
 * the keyboard, container queries answering the canvas's width rather than the
 * window's, and reduced motion.
 * @param {import("playwright-core").Browser} browser
 */
async function interactions(browser) {
  const url = (entry, theme = "light") => `${base}?entry=${entry}&theme=${theme}`;
  const expect = (ok, what) => {
    drawn += 1;
    if (!ok) failures.push(`behaviour: ${what}`);
  };
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on("pageerror", (e) => failures.push(`behaviour: script error: ${e.message}`));
  // q(selector) finds an element inside the canvas's shadow tree, from page code written as strings below.
  await page.addInitScript("window.q = (s) => document.querySelector('agent-canvas').shadowRoot.querySelector(s);");
  const open = async (entry, theme) => {
    await page.goto(url(entry, theme));
    await page.waitForSelector("html[data-ready]");
    await page.evaluate("window.__events = []; document.addEventListener('canvas-action', (e) => window.__events.push(e.detail));");
  };
  const events = () => page.evaluate("window.__events");

  // Decision, with the mouse.
  await open("example-decision");
  expect(await page.locator("agent-canvas input[type=radio]").first().isChecked(), "the recommended option starts selected");
  expect((await events()).length === 0, "nothing is sent before the person chooses");
  await page.locator("agent-canvas button", { hasText: "Choose this" }).click();
  let sent = await events();
  expect(sent.length === 1 && sent[0].name === "decide" && sent[0].context.choice === "pg" && sent[0].sourceComponentId === "root", `a click sends decide with the recommended option (got ${JSON.stringify(sent)})`);
  expect((await page.locator("agent-canvas button").count()) === 0, "the settled decision has no buttons");
  expect(await page.evaluate("document.querySelector('agent-canvas').shadowRoot.activeElement?.hasAttribute('data-settled') ?? false"), "focus moves to the settled block");

  // Decision, with the keyboard only: Tab to the group, arrow to the other option, Enter.
  await open("example-decision");
  await page.keyboard.press("Tab");
  expect(await page.evaluate("document.querySelector('agent-canvas').shadowRoot.activeElement?.getAttribute('type') === 'radio'"), "Tab reaches the options");
  await page.keyboard.press("ArrowDown");
  expect(await page.locator("agent-canvas input[type=radio]").nth(1).isChecked(), "an arrow key moves the choice");
  expect((await events()).length === 0, "moving the choice sends nothing");
  await page.keyboard.press("Enter");
  sent = await events();
  expect(sent.length === 1 && sent[0].context.choice === "redis", `Enter sends the chosen option (got ${JSON.stringify(sent)})`);

  // None of these, with a note, using the keyboard only: the radio group, the note, "Choose this", then "None of these".
  await open("example-decision");
  const focused = () => page.evaluate("document.querySelector('agent-canvas').shadowRoot.activeElement?.textContent?.trim() || document.querySelector('agent-canvas').shadowRoot.activeElement?.className || ''");
  await page.keyboard.press("Tab"); // into the options
  await page.keyboard.press("Tab"); // the note field
  expect((await focused()) === "note-input", "Tab reaches the note field after the options");
  await page.keyboard.type("  Neither, we will keep what we have.  ");
  await page.keyboard.press("Tab");
  expect((await focused()) === "Choose this", "then the choose button");
  await page.keyboard.press("Tab");
  expect((await focused()) === "None of these", "then None of these, reachable by keyboard");
  expect((await events()).length === 0, "typing a note sends nothing");
  await page.keyboard.press("Enter");
  sent = await events();
  expect(
    sent.length === 1 && sent[0].name === "decide" && sent[0].sourceComponentId === "root" && sent[0].context.choice === null && sent[0].context.declined === true && sent[0].context.note === "Neither, we will keep what we have.",
    `None of these sends the decline with the trimmed note (got ${JSON.stringify(sent)})`,
  );
  expect((await page.locator("agent-canvas button").count()) === 0, "the declined decision has no buttons");
  expect(await page.evaluate("q('.verdict').textContent.includes('None of these')"), "the settled view shows the decline");
  expect(await page.evaluate("q('.settled-note').textContent === 'Your note: Neither, we will keep what we have.'"), "the settled view shows the note");
  expect((await page.locator("agent-canvas .option.chosen").count()) === 0, "no option is marked chosen");

  // None of these with the mouse and no note: the event has no note at all, and a note with markup stays text.
  await open("example-decision");
  await page.locator("agent-canvas button", { hasText: "None of these" }).click();
  sent = await events();
  expect(sent.length === 1 && sent[0].context.declined === true && !("note" in sent[0].context), `a decline without a note has no note key (got ${JSON.stringify(sent)})`);
  await open("example-decision");
  await page.locator("agent-canvas input.note-input").fill('<img src=x onerror="window.__pwned=1"> <b>bold</b>');
  await page.locator("agent-canvas button", { hasText: "Choose this" }).click();
  sent = await events();
  expect(sent[0].context.choice === "pg" && sent[0].context.note === '<img src=x onerror="window.__pwned=1"> <b>bold</b>', "a note goes with a chosen option, exactly as written");
  expect(await page.evaluate("!window.__pwned && !q('.settled-note img') && !q('.settled-note b') && q('.settled-note').textContent.includes('<b>bold</b>')"), "a note that looks like markup is shown as text");

  // The decline is quiet: a secondary button, placed after the options and after the primary one.
  await open("example-decision");
  expect(await page.evaluate("!q('button.button.primary + button').classList.contains('primary') && q('button.button.primary + button').textContent === 'None of these'"), "None of these follows the primary button in the secondary style");
  expect(await page.evaluate("getComputedStyle(q('.note label')).textTransform === 'none'"), "the note's label is not set in capitals");

  // The host owns every effect: a link only opens in a new tab, and nothing but a decision or a confirmation raises an action.
  await open("example-text");
  expect(await page.evaluate("[...document.querySelector('agent-canvas').shadowRoot.querySelectorAll('a')].every((a) => a.target === '_blank' && /noopener/.test(a.rel))"), "links open in a new tab, without the page's context");
  await page.evaluate("for (const el of document.querySelector('agent-canvas').shadowRoot.querySelectorAll('button, a')) el.addEventListener('click', (e) => e.preventDefault())");
  expect((await events()).length === 0, "a block that is not a decision raises no action");

  // Confirm, with a note.
  await open("example-confirm");
  await page.locator("agent-canvas input.note-input").fill("Wait for Monday.");
  await page.locator("agent-canvas button", { hasText: "Stop" }).click();
  sent = await events();
  expect(sent.length === 1 && sent[0].context.choice === "stop" && sent[0].context.note === "Wait for Monday.", `a Confirm sends its note (got ${JSON.stringify(sent)})`);
  expect((await page.locator("agent-canvas button", { hasText: "None of these" }).count()) === 0, "a Confirm has no None of these");

  // Confirm.
  await open("example-confirm");
  await page.locator("agent-canvas button", { hasText: "Proceed" }).click();
  sent = await events();
  expect(sent.length === 1 && sent[0].name === "confirm" && sent[0].context.choice === "proceed", `Proceed sends confirm (got ${JSON.stringify(sent)})`);

  // A host showing a choice made earlier.
  await open("example-decision");
  await page.evaluate("document.querySelector('agent-canvas').settle('root', 'redis')");
  expect((await events()).length === 0 && (await page.locator("agent-canvas button").count()) === 0, "settle() shows a choice and raises no event");
  await open("example-decision");
  await page.evaluate("document.querySelector('agent-canvas').settle('root', { choice: null, declined: true, note: 'Not now.' })");
  expect((await events()).length === 0 && (await page.evaluate("q('.verdict').textContent.includes('None of these') && q('.settled-note').textContent.includes('Not now.')")), "settle() takes a decline with a note");

  // Container queries follow the canvas, not the window: a 340px column on a 1,200px window.
  await open("example-table");
  const display = (selector) => page.evaluate(`getComputedStyle(q(${JSON.stringify(selector)})).display`);
  expect((await display("tbody td")) === "table-cell", "a table is a table in a wide canvas");
  await page.evaluate("document.querySelector('main').style.width = '340px'");
  await page.waitForTimeout(100);
  expect((await display("tbody td")) === "flex", "the same table becomes labelled cards in a narrow canvas, in a wide window");
  await open("example-timeline");
  expect((await display("ol.timeline")) === "grid", "a timeline runs across a wide canvas");
  await page.evaluate("document.querySelector('main').style.width = '340px'");
  await page.waitForTimeout(100);
  expect((await display("ol.timeline")) === "flex", "a timeline runs down a narrow canvas");

  // Reduced motion turns the movement off.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open("extra-streaming");
  expect(await page.evaluate("getComputedStyle(q('.placeholder')).animationName === 'none'"), "the placeholder does not pulse under reduced motion");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open("extra-streaming");
  expect(await page.evaluate("getComputedStyle(q('.placeholder')).animationName !== 'none'"), "the placeholder pulses otherwise");

  // The three themes really differ, and follow-page takes the page's own font.
  const colourOf = async (theme) => {
    await open("example-callout", theme);
    return page.evaluate("getComputedStyle(q('.callout')).backgroundColor");
  };
  const [light, dark, follow] = [await colourOf("light"), await colourOf("dark"), await colourOf("follow-page")];
  expect(light !== dark && dark !== follow && light !== follow, `the themes differ (${light}, ${dark}, ${follow})`);
  await open("example-text", "follow-page");
  expect(await page.evaluate("getComputedStyle(q('.text')).fontFamily.includes('Georgia')"), "follow-page takes the page's font");
  await open("example-text", "light");
  expect(await page.evaluate("!getComputedStyle(q('.text')).fontFamily.includes('Georgia')"), "light has its own font");
  await page.close();
  console.log(`behaviour checks run`);
}

/**
 * One contact sheet per theme and width: every entry, as a picture, in
 * columns, with its name above it.
 * @param {string[]} entries
 */
async function buildSheets(entries) {
  mkdirSync(SHEETS, { recursive: true });
  for (const f of readdirSync(SHEETS)) rmSync(join(SHEETS, f));
  // Pictures are shown at 70% (360 wide) and 40% (1,200 wide), so a sheet stays a sheet.
  const layout = { 360: { columns: 9, scale: 0.7 }, 1200: { columns: 4, scale: 0.4 } };
  const browser2 = await chromium.launch({ executablePath: BROWSER });
  try {
    for (const theme of THEMES) {
      for (const width of WIDTHS) {
        const { columns, scale } = layout[width];
        const dir = join(SHOTS, `${theme}-${width}`);
        const cell = Math.round(width * scale);
        const bg = theme === "dark" ? "#0d1117" : "#f3f4f7";
        const fg = theme === "dark" ? "#c9d1d9" : "#333";
        const figures = entries.map((id) => `<figure><figcaption>${id}</figcaption><img src="file://${join(dir, `${id}.png`)}" width="${cell}"></figure>`).join("");
        const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:${bg};color:${fg};font:12px system-ui}h1{font-size:15px;margin:0 0 12px}.cols{column-count:${columns};column-gap:16px;width:${columns * (cell + 16)}px}figure{margin:0 0 18px;break-inside:avoid}figcaption{margin-bottom:4px;opacity:.75}img{display:block;border:1px solid #8886}</style><h1>agent-canvas, theme ${theme}, ${width}px wide</h1><div class="cols">${figures}</div>`;
        const tmp = join(SHEETS, ".sheet.html");
        writeFileSync(tmp, html);
        const page = await browser2.newPage({ viewport: { width: columns * (cell + 16) + 32, height: 800 } });
        await page.goto(`file://${tmp}`, { waitUntil: "load" });
        // JPEG keeps the six sheets small enough to commit; they are for finding a
        // picture to look at, and the full-size PNGs are in renderer/shots/.
        await page.screenshot({ path: join(SHEETS, `${theme}-${width}.jpg`), fullPage: true, type: "jpeg", quality: 62 });
        await page.close();
        rmSync(tmp);
      }
    }
  } finally {
    await browser2.close();
  }
  const total = readdirSync(SHEETS).reduce((sum, f) => sum + statSync(join(SHEETS, f)).size, 0);
  console.log(`contact sheets: ${(total / 1e6).toFixed(1)} MB in ${SHEETS}`);
}
