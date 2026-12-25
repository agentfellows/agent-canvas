// Contrast of the fixed themes: WCAG 2.2 AA asks 4.5 to 1 for text and 3 to 1
// for the marks and controls a person must see. The tokens are read from
// renderer/theme.js, so a change to a colour is checked.

import assert from "node:assert/strict";
import { test } from "node:test";
import { DARK, LIGHT, SHARED, TOKENS } from "../renderer/theme.js";

/** Resolves a token's value to [r, g, b], following var() and color-mix(). */
function resolve(value, map) {
  value = value.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16));
  const ref = /^var\((--[a-z0-9-]+)\)$/.exec(value);
  if (ref) return resolve(map[ref[1]], map);
  const mix = /^color-mix\(in srgb, (var\(--[a-z0-9-]+\)|#[0-9a-f]{6}) (\d+)%, (var\(--[a-z0-9-]+\)|#[0-9a-f]{6})\)$/i.exec(value);
  if (mix) {
    const a = resolve(mix[1], map);
    const b = resolve(mix[3], map);
    const p = Number(mix[2]) / 100;
    return a.map((x, i) => x * p + b[i] * (1 - p));
  }
  throw new Error(`cannot resolve ${value}`);
}

const luminance = ([r, g, b]) => {
  const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const [name, theme] of /** @type {Array<[string, Record<string, string>]>} */ ([["light", LIGHT], ["dark", DARK]])) {
  const map = { ...SHARED, ...theme };
  const colour = (token) => resolve(map[token], map);
  const check = (foreground, background, minimum, why) => {
    const got = ratio(colour(foreground), colour(background));
    assert.ok(got >= minimum, `${name}: ${why}: ${foreground} on ${background} is ${got.toFixed(2)}, needs ${minimum}`);
  };

  test(`${name}: text reads on every surface it sits on (4.5 to 1)`, () => {
    for (const surface of ["--canvas-surface", "--canvas-surface-alt", "--canvas-accent-soft"]) {
      check("--canvas-text", surface, 4.5, "main text");
      check("--canvas-text-muted", surface, 4.5, "secondary text");
    }
    check("--canvas-accent-ink", "--canvas-surface", 4.5, "links");
    check("--canvas-accent-text", "--canvas-accent", 4.5, "button text");
  });

  test(`${name}: each tone's text reads on its wash and on the surface (4.5 to 1)`, () => {
    for (const tone of ["info", "success", "warning", "danger"]) {
      check(`--canvas-${tone}-text`, `--canvas-${tone}-bg`, 4.5, `${tone} text on its wash`);
      check(`--canvas-${tone}-text`, "--canvas-surface", 4.5, `${tone} text on the surface`);
      check("--canvas-text", `--canvas-${tone}-bg`, 4.5, `body text on the ${tone} wash`);
    }
  });

  test(`${name}: icons, marks, controls and the focus ring are seen (3 to 1)`, () => {
    for (const tone of ["info", "success", "warning", "danger"]) {
      check(`--canvas-${tone}`, `--canvas-${tone}-bg`, 3, `${tone} icon on its wash`);
      check(`--canvas-${tone}`, "--canvas-surface", 3, `${tone} icon on the surface`);
    }
    check("--canvas-accent", "--canvas-surface", 3, "accent ring");
    check("--canvas-border-strong", "--canvas-surface", 3, "radio and button borders");
    check("--canvas-focus", "--canvas-surface", 3, "focus ring");
    for (let i = 1; i <= 8; i += 1) check(`--canvas-series-${i}`, "--canvas-surface", 3, `chart series ${i}`);
  });

  test(`${name}: text on a highlighted passage reads`, () => {
    // The Highlight block washes the warning colour at 24% over the page colour.
    const wash = { ...map, "--wash": `color-mix(in srgb, var(--canvas-warning) 24%, var(--canvas-surface-solid))` };
    const got = ratio(resolve(wash["--canvas-text"], wash), resolve(wash["--wash"], wash));
    assert.ok(got >= 4.5, `${name}: highlighted text is ${got.toFixed(2)}`);
  });
}

test("every token a theme sets is described, and no description is for a token that is gone", () => {
  const described = new Set(Object.keys(TOKENS));
  const used = new Set([...Object.keys(LIGHT), ...Object.keys(DARK), ...Object.keys(SHARED)]);
  for (const token of used) {
    const base = token.replace(/-[2-8]$/, "-1");
    assert.ok(described.has(token) || described.has(base), `${token} has no description in TOKENS`);
  }
  for (const token of described) assert.ok(used.has(token), `${token} is described but no theme sets it`);
});
