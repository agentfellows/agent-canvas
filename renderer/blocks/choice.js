// Decision and Confirm: the two blocks a person answers (RFC 0001, section 5).
//
// The recommended option is marked and already selected, and nothing is sent
// until the person presses the button. The canvas then raises a
// `canvas-action` event and draws the block again as settled, which shows
// the choice and cannot be changed. `ctx.choose` is how a block tells the
// canvas; `ctx.settled` is how the canvas tells a block a choice was made.

import { h, list, str } from "../dom.js";
import { icon } from "../icons.js";
import { renderInline, renderMarkdown } from "../markdown.js";

/**
 * @param {unknown} option
 * @returns {{ id: string, title: string, summary: string, pros: string[], cons: string[] } | null}
 */
function readOption(option) {
  if (option === null || typeof option !== "object") return null;
  const o = /** @type {Record<string, unknown>} */ (option);
  if (typeof o.id !== "string") return null;
  return {
    id: o.id,
    title: str(o.title) || o.id,
    summary: str(o.summary),
    pros: list(o.pros).map(str),
    cons: list(o.cons).map(str),
  };
}

/**
 * @param {string} title
 * @param {string[]} items
 * @param {"pros" | "cons"} kind
 */
function reasons(title, items, kind) {
  if (items.length === 0) return null;
  return h(
    "div",
    { part: `decision-${kind}` },
    h("div", { class: "pc-title" }, title),
    h(
      "ul",
      { class: `pc-list ${kind}` },
      items.map((text) => h("li", {}, icon(kind === "pros" ? "plus" : "minus", 14), h("span", {}, renderInline(text)))),
    ),
  );
}

/**
 * The title, summary, pros and cons of one option.
 * @param {NonNullable<ReturnType<typeof readOption>>} o
 * @param {Node[]} badges
 */
function optionBody(o, badges) {
  const body = h("div", { class: "option-main" }, h("div", { class: "option-title", part: "option-title" }, o.title, badges));
  if (o.summary !== "") body.append(h("div", { class: "option-summary", part: "option-summary" }, renderInline(o.summary)));
  if (o.pros.length > 0 || o.cons.length > 0) {
    body.append(h("div", { class: "pros-cons" }, reasons("Pros", o.pros, "pros"), reasons("Cons", o.cons, "cons")));
  }
  return body;
}

const recommendedBadge = () => h("span", { class: "badge", part: "badge badge-recommended" }, icon("check", 12), "Recommended");
const chosenBadge = () => h("span", { class: "badge quiet", part: "badge badge-chosen" }, icon("check", 12), "Chosen");

/** @type {import("../types.js").BlockRenderer} */
export function renderDecision(c, ctx) {
  const options = list(c.options).map(readOption).filter((o) => o !== null);
  const recommended = str(c.recommended);
  const question = str(c.question);
  const why = str(c.why);
  const recommendedOption = options.find((o) => o.id === recommended);

  if (ctx.settled !== undefined) return settledDecision(question, options, recommended, ctx.settled);

  const name = `decision-${ctx.surfaceId}-${ctx.id}`;
  const button = h("button", { type: "button", class: "button primary", part: "button" }, icon("check", 16), "Choose this");
  /** @type {Array<{ input: HTMLInputElement, label: HTMLElement }>} */
  const rows = [];
  const list_ = h("ul", { class: "options", part: "decision-options" });

  for (const o of options) {
    const input = /** @type {HTMLInputElement} */ (h("input", { type: "radio", name, value: o.id }));
    const isRecommended = o.id === recommended;
    const label = h(
      "label",
      { class: `option${isRecommended ? " recommended" : ""}`, part: `option${isRecommended ? " option-recommended" : ""}` },
      h("div", { class: "option-head" }, input, optionBody(o, isRecommended ? [recommendedBadge()] : [])),
    );
    rows.push({ input, label });
    list_.append(h("li", {}, label));
  }

  // The recommendation starts selected. If it names no option, nothing is
  // selected and the button waits.
  const refresh = () => {
    let any = false;
    for (const { input, label } of rows) {
      label.classList.toggle("selected", input.checked);
      any = any || input.checked;
    }
    if (any) button.removeAttribute("disabled");
    else button.setAttribute("disabled", "");
  };
  const start = rows.find((r) => r.input.value === recommended);
  if (start) start.input.checked = true;
  for (const { input } of rows) input.addEventListener("change", refresh);
  refresh();

  const choose = () => {
    const picked = rows.find((r) => r.input.checked);
    if (picked) ctx.choose(picked.input.value);
  };
  button.addEventListener("click", choose);
  // Enter on an option sends the choice, as it would in a form.
  list_.addEventListener("keydown", (event) => {
    if (/** @type {KeyboardEvent} */ (event).key === "Enter") {
      event.preventDefault();
      choose();
    }
  });

  const fieldset = h("fieldset", {}, h("legend", { class: "question", part: "decision-question" }, question), list_);
  const el = h("div", { class: "choice decision", part: "decision" }, fieldset);
  if (why !== "") {
    const lead = recommendedOption ? `Why we recommend ${recommendedOption.title}` : "Why we recommend it";
    const box = h("div", { class: "why", part: "decision-why" }, h("div", { class: "lead" }, lead));
    box.append(renderMarkdown(why));
    el.append(box);
  }
  el.append(h("div", { class: "actions" }, button, h("span", { class: "muted small" }, "Nothing is sent until you choose.")));
  return { el };
}

/**
 * @param {string} question
 * @param {Array<NonNullable<ReturnType<typeof readOption>>>} options
 * @param {string} recommended
 * @param {string} choice
 */
function settledDecision(question, options, recommended, choice) {
  const chosen = options.find((o) => o.id === choice);
  const list_ = h("ul", { class: "options", part: "decision-options" });
  for (const o of options) {
    const isChosen = o.id === choice;
    const badges = [];
    if (o.id === recommended) badges.push(recommendedBadge());
    if (isChosen) badges.push(chosenBadge());
    const classes = ["option", isChosen ? "chosen" : "", o.id === recommended ? "recommended" : ""].join(" ");
    list_.append(h("li", {}, h("div", { class: classes, part: `option${isChosen ? " option-chosen" : ""}` }, h("div", { class: "option-head" }, optionBody(o, badges)))));
  }
  const matched = choice === recommended ? " (the recommendation)" : "";
  const verdict = h("p", { class: "verdict", part: "decision-verdict" }, icon("success", 18), h("span", {}, `Chosen: ${chosen ? chosen.title : choice}${matched}`));
  const el = h(
    "div",
    { class: "choice decision settled", part: "decision decision-settled", role: "group", "aria-label": question, tabindex: "-1", "data-settled": "" },
    h("p", { class: "question", part: "decision-question" }, question),
    verdict,
    list_,
  );
  return { el };
}

/** @type {import("../types.js").BlockRenderer} */
export function renderConfirm(c, ctx) {
  const question = str(c.question);
  const consequence = str(c.consequence);
  const recommended = str(c.recommended);
  const words = { proceed: "Proceed", stop: "Stop" };

  if (ctx.settled !== undefined) {
    const matched = ctx.settled === recommended ? " (the recommendation)" : "";
    const el = h(
      "div",
      { class: "choice confirm settled", part: "confirm confirm-settled", role: "group", "aria-label": question, tabindex: "-1", "data-settled": "" },
      h("p", { class: "question", part: "confirm-question" }, question),
      consequence === "" ? null : h("div", { class: "consequence" }, renderInline(consequence)),
      h("p", { class: "verdict", part: "confirm-verdict" }, icon("success", 18), h("span", {}, `Chosen: ${words[/** @type {"proceed" | "stop"} */ (ctx.settled)] ?? ctx.settled}${matched}`)),
    );
    return { el };
  }

  const actions = h("div", { class: "confirm-actions" });
  for (const choice of /** @type {const} */ (["proceed", "stop"])) {
    const isRecommended = choice === recommended;
    const button = h(
      "button",
      { type: "button", class: `button${isRecommended ? " primary" : ""}`, part: `button${isRecommended ? " button-recommended" : ""}` },
      words[choice],
    );
    button.addEventListener("click", () => ctx.choose(choice));
    actions.append(h("div", { class: "confirm-choice" }, button, isRecommended ? recommendedBadge() : null));
  }
  const el = h(
    "div",
    { class: "choice confirm", part: "confirm", role: "group", "aria-label": question },
    h("p", { class: "question", part: "confirm-question" }, question),
    consequence === "" ? null : h("div", { class: "consequence", part: "confirm-consequence" }, renderInline(consequence)),
    actions,
  );
  return { el };
}
