// The theme: every colour, font, size, corner and space the canvas draws with
// is a CSS custom property, and this file is the one place that lists them.
//
// A host restyles the canvas by setting any of these on the `<agent-canvas>`
// element itself, for example:
//
//   agent-canvas { --canvas-accent: #0a7d5a; --canvas-radius: 4px; }
//
// A rule written in the page beats the theme's own `:host` rule, and custom
// properties reach into the shadow DOM, so no more is needed. (Setting them
// on an ancestor, such as `body`, does not work: the theme sets each token
// on the element, which hides what it would inherit.)
// The renderer ships three themes, chosen by the `theme` attribute:
//
//   light         fixed light colours.
//   dark          fixed dark colours.
//   follow-page   the default. Takes the page's font and text colour, and
//                 draws surfaces, borders and tints as shades of that text
//                 colour (`currentColor`), so it suits a light or a dark page.
//
// For finer changes, each main part of a block also has a `part` name, so a
// host can write `agent-canvas::part(callout) { ... }`.

/**
 * What each token is for. The values are in the three maps below.
 * @type {Record<string, string>}
 */
export const TOKENS = {
  "--canvas-font": "Font family of all text.",
  "--canvas-font-mono": "Font family of code.",
  "--canvas-font-size": "Body text size. Smaller and larger text is a multiple of it.",
  "--canvas-line-height": "Line height of body text.",
  "--canvas-text": "Text colour.",
  "--canvas-text-muted": "Secondary text: labels, hints, captions.",
  "--canvas-surface": "Cards and panels.",
  "--canvas-surface-alt": "Quiet fills: table headers, tracks, hovers.",
  "--canvas-surface-solid": "A solid colour matching the page behind the canvas (chart gaps, icon cut-outs).",
  "--canvas-border": "Hairlines and card borders.",
  "--canvas-border-strong": "Borders of controls such as radio buttons.",
  "--canvas-accent": "Buttons, rings, progress, the recommended mark.",
  "--canvas-accent-text": "Text on an accent fill.",
  "--canvas-accent-ink": "Accent used as text on a surface.",
  "--canvas-accent-soft": "A light wash of the accent, for a selected option.",
  "--canvas-focus": "The focus ring.",
  "--canvas-info": "Info icon and marks.",
  "--canvas-info-text": "Info text, readable on its own wash.",
  "--canvas-info-bg": "Info wash behind a callout or tag.",
  "--canvas-success": "Success icon and marks (the same four for the tones below).",
  "--canvas-success-text": "",
  "--canvas-success-bg": "",
  "--canvas-warning": "",
  "--canvas-warning-text": "",
  "--canvas-warning-bg": "",
  "--canvas-danger": "",
  "--canvas-danger-text": "",
  "--canvas-danger-bg": "",
  "--canvas-series-1": "Chart series colours, 1 to 8. Marks also differ in shape or dash and carry values, so colour is never the only key.",
  "--canvas-radius": "Corner radius of cards.",
  "--canvas-radius-sm": "Corner radius of small things: buttons, inputs.",
  "--canvas-space": "One unit of space. Gaps and paddings are multiples of it.",
  "--canvas-shadow": "Shadow of raised surfaces.",
  "--canvas-transition": "Duration of small movements. Zero when the person asks for less motion.",
};

const SYSTEM_FONT =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

/** The values that do not change with the colour scheme. */
export const SHARED = {
  "--canvas-font": SYSTEM_FONT,
  "--canvas-font-mono": MONO_FONT,
  "--canvas-font-size": "15px",
  "--canvas-line-height": "1.5",
  "--canvas-radius": "12px",
  "--canvas-radius-sm": "8px",
  "--canvas-space": "0.25rem",
  "--canvas-transition": "120ms",
};

/** A wash of a colour over a surface: how tinted backgrounds are made. */
const wash = (colour, base, percent) => `color-mix(in srgb, ${colour} ${percent}%, ${base})`;

/**
 * Builds the four tone tokens for each tone from its colour, its text colour
 * and the surface the wash lies on.
 * @param {Record<string, [string, string]>} tones tone name -> [mark colour, text colour]
 * @param {string} base What the wash is mixed with.
 * @param {number} percent How strong the wash is.
 */
function toneTokens(tones, base, percent) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const [name, [mark, text]] of Object.entries(tones)) {
    out[`--canvas-${name}`] = mark;
    out[`--canvas-${name}-text`] = text;
    out[`--canvas-${name}-bg`] = wash(`var(--canvas-${name})`, base, percent);
  }
  return out;
}

/** Fixed light colours. Pairs were checked for WCAG AA by `test/theme.test.js`. */
export const LIGHT = {
  "--canvas-text": "#1a2230",
  "--canvas-text-muted": "#515c6e",
  "--canvas-surface": "#ffffff",
  "--canvas-surface-alt": "#f2f4f8",
  "--canvas-surface-solid": "#ffffff",
  "--canvas-border": "#dde1e9",
  "--canvas-border-strong": "#7a8699",
  "--canvas-accent": "#2a4fd0",
  "--canvas-accent-text": "#ffffff",
  "--canvas-accent-ink": "#2a4fd0",
  "--canvas-accent-soft": "#eaeffd",
  "--canvas-focus": "#2a4fd0",
  ...toneTokens(
    {
      info: ["#1f66b8", "#174f91"],
      success: ["#1a7f46", "#126237"],
      warning: ["#b25e00", "#7f4400"],
      danger: ["#c42b2b", "#a01f1f"],
    },
    "var(--canvas-surface)",
    11,
  ),
  "--canvas-series-1": "#2a4fd0",
  "--canvas-series-2": "#c8470d",
  "--canvas-series-3": "#1a7f46",
  "--canvas-series-4": "#9a33b3",
  "--canvas-series-5": "#0b6f83",
  "--canvas-series-6": "#a37b00",
  "--canvas-series-7": "#c2255c",
  "--canvas-series-8": "#586275",
  "--canvas-shadow": "0 1px 2px rgb(20 30 50 / 8%), 0 4px 12px rgb(20 30 50 / 6%)",
};

/** Fixed dark colours, checked the same way. */
export const DARK = {
  "--canvas-text": "#e7ebf2",
  "--canvas-text-muted": "#a6b1c2",
  "--canvas-surface": "#171d28",
  "--canvas-surface-alt": "#1f2733",
  "--canvas-surface-solid": "#171d28",
  "--canvas-border": "#2d3748",
  "--canvas-border-strong": "#7d8aa0",
  "--canvas-accent": "#8aa4ff",
  "--canvas-accent-text": "#0b1226",
  "--canvas-accent-ink": "#a9bcff",
  "--canvas-accent-soft": "#212c4d",
  "--canvas-focus": "#a9bcff",
  ...toneTokens(
    {
      info: ["#68a8f5", "#9cc6fa"],
      success: ["#46bf78", "#82dca8"],
      warning: ["#eca43a", "#f6c47c"],
      danger: ["#f77a7a", "#ffa5a5"],
    },
    "var(--canvas-surface)",
    16,
  ),
  "--canvas-series-1": "#8aa4ff",
  "--canvas-series-2": "#ff9f5c",
  "--canvas-series-3": "#5fd08b",
  "--canvas-series-4": "#d68ef2",
  "--canvas-series-5": "#4fd1e0",
  "--canvas-series-6": "#f2cb55",
  "--canvas-series-7": "#ff7fab",
  "--canvas-series-8": "#a6b1c2",
  "--canvas-shadow": "0 1px 2px rgb(0 0 0 / 30%), 0 4px 12px rgb(0 0 0 / 25%)",
};

/**
 * The page-following theme. Font and text colour are the page's own.
 * Surfaces are shades of the text colour, so they suit any page. The tones
 * are mid-strength colours that read on light and on dark; their text
 * colour is the tone mixed toward the page's text colour.
 */
export const FOLLOW_PAGE = {
  "--canvas-font": "inherit",
  "--canvas-font-size": "inherit",
  "--canvas-text": "currentColor",
  "--canvas-text-muted": "color-mix(in srgb, currentColor 72%, transparent)",
  "--canvas-surface": "color-mix(in srgb, currentColor 5%, transparent)",
  "--canvas-surface-alt": "color-mix(in srgb, currentColor 8%, transparent)",
  "--canvas-surface-solid": "Canvas",
  "--canvas-border": "color-mix(in srgb, currentColor 18%, transparent)",
  "--canvas-border-strong": "color-mix(in srgb, currentColor 55%, transparent)",
  "--canvas-accent": "#3d63e8",
  "--canvas-accent-text": "#ffffff",
  "--canvas-accent-ink": "color-mix(in srgb, #3d63e8 62%, currentColor)",
  "--canvas-accent-soft": "color-mix(in srgb, #3d63e8 14%, transparent)",
  "--canvas-focus": "#5b7cf5",
  ...toneTokens(
    {
      info: ["#3b82d6", "color-mix(in srgb, #3b82d6 55%, currentColor)"],
      success: ["#2f9e5f", "color-mix(in srgb, #2f9e5f 55%, currentColor)"],
      warning: ["#d98a1f", "color-mix(in srgb, #d98a1f 55%, currentColor)"],
      danger: ["#dc4a4a", "color-mix(in srgb, #dc4a4a 55%, currentColor)"],
    },
    "transparent",
    14,
  ),
  "--canvas-series-1": "#4f74f0",
  "--canvas-series-2": "#e8742f",
  "--canvas-series-3": "#33a867",
  "--canvas-series-4": "#b05bd0",
  "--canvas-series-5": "#2aa6b8",
  "--canvas-series-6": "#c9a00f",
  "--canvas-series-7": "#dd4a80",
  "--canvas-series-8": "#7d879a",
  "--canvas-shadow": "none",
};

/**
 * @param {string} selector
 * @param {Record<string, string>} tokens
 * @returns {string}
 */
function rule(selector, tokens) {
  const lines = Object.entries(tokens).map(([name, value]) => `  ${name}: ${value};`);
  return `${selector} {\n${lines.join("\n")}\n}`;
}

/**
 * The CSS that sets the tokens for the three themes. Follow-page is the
 * default, so a canvas with no `theme` attribute, or an unknown one, follows
 * the page.
 * @returns {string}
 */
export function themeCss() {
  return [
    rule(":host", { ...SHARED, ...FOLLOW_PAGE }),
    rule(':host([theme="light"])', { ...LIGHT, "--canvas-font-size": SHARED["--canvas-font-size"], "--canvas-font": SHARED["--canvas-font"] }),
    rule(':host([theme="dark"])', { ...DARK, "--canvas-font-size": SHARED["--canvas-font-size"], "--canvas-font": SHARED["--canvas-font"] }),
    // The system accent colour, where the browser offers one, suits a page-following theme.
    `@supports (color: AccentColor) {\n  :host(:not([theme="light"]):not([theme="dark"])) {\n    --canvas-accent: AccentColor;\n    --canvas-accent-text: AccentColorText;\n    --canvas-accent-ink: color-mix(in srgb, AccentColor 62%, currentColor);\n    --canvas-accent-soft: color-mix(in srgb, AccentColor 14%, transparent);\n  }\n}`,
    "@media (prefers-reduced-motion: reduce) {\n  :host { --canvas-transition: 0s; }\n}",
  ].join("\n\n");
}
