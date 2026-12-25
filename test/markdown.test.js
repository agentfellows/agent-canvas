// The narrow Markdown: what it understands, and what it must never turn
// into an element, a link or a fetch.

import "./dom.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseInline, parseMarkdown, renderMarkdown, toInlineMarkdown, toMarkdown } from "../renderer/markdown.js";

/** Renders Markdown into a div and returns its HTML as the tests see it. */
function html(src) {
  const div = document.createElement("div");
  div.append(renderMarkdown(src));
  return div;
}

test("emphasis, inline code and https links become elements", () => {
  const div = html("A **bold** and *italic* word, `code`, and [docs](https://example.com/docs).");
  assert.equal(div.querySelectorAll("strong").length, 1);
  assert.equal(div.querySelectorAll("em").length, 1);
  assert.equal(div.querySelector("code")?.textContent, "code");
  const a = div.querySelector("a");
  assert.equal(a?.getAttribute("href"), "https://example.com/docs");
  assert.equal(a?.getAttribute("target"), "_blank");
  assert.equal(a?.getAttribute("rel"), "noopener noreferrer");
});

test("a link shows its address, as a title and beside the words", () => {
  const div = html("[the docs](https://example.com/docs)");
  assert.equal(div.querySelector("a")?.getAttribute("title"), "https://example.com/docs");
  assert.match(div.textContent ?? "", /the docs \(example\.com\)/);
});

test("a link whose words already name the host is not repeated", () => {
  const div = html("[example.com](https://example.com/x)");
  assert.equal(div.textContent, "example.com");
});

test("the host shown is the real one, not the one a link tries to look like", () => {
  const div = html("[bank.example](https://bank.example@evil.example/login)");
  // The words say bank.example, but the address goes to evil.example, so say so.
  assert.match(div.textContent ?? "", /\(bank\.example@evil\.example\)|\(evil\.example\)/);
});

test("lists: bullets and numbers, and a paragraph before them", () => {
  const div = html("Intro line\n\n- one\n- two with **bold**\n\n1. first\n2. second");
  assert.equal(div.querySelectorAll("p").length, 1);
  assert.equal(div.querySelectorAll("ul > li").length, 2);
  assert.equal(div.querySelectorAll("ol > li").length, 2);
  assert.equal(div.querySelector("ul li:nth-child(2) strong")?.textContent, "bold");
});

test("HTML is shown as text, never built", () => {
  const attacks = [
    '<img src=x onerror="window.__pwned=1">',
    "<script>window.__pwned=1</script>",
    '<a href="https://example.com" onclick="x()">hi</a>',
    "<iframe src=https://evil.example></iframe>",
    "<b>bold</b>",
    "<style>*{display:none}</style>",
    "<svg onload=alert(1)>",
  ];
  for (const attack of attacks) {
    const div = html(`before ${attack} after`);
    assert.equal(div.querySelectorAll("img, script, a, iframe, b, style, svg").length, 0, attack);
    assert.ok((div.textContent ?? "").includes(attack), `shown as written: ${attack}`);
  }
});

test("HTML inside emphasis, code and links is still only text", () => {
  const div = html("**<img src=x onerror=1>** `<script>` [<b>x</b>](https://example.com)");
  assert.equal(div.querySelectorAll("img, script, b").length, 0);
  assert.ok((div.textContent ?? "").includes("<img src=x onerror=1>"));
});

test("a link that is not https is plain text, whatever it is", () => {
  const sources = [
    "[click](javascript:alert(1))",
    "[click](JaVaScRiPt:alert(1))",
    "[click](data:text/html,hello)",
    "[click](http://example.com)",
    "[click](//example.com)",
    "[click](ftp://example.com/file)",
    "[click](vbscript:x)",
    "[click](/relative/path)",
  ];
  for (const src of sources) {
    const div = html(src);
    assert.equal(div.querySelectorAll("a").length, 0, src);
    assert.equal(div.textContent, src, `shown as written: ${src}`);
  }
});

test("image syntax is plain text and nothing is fetched", () => {
  for (const src of ["![alt](https://tracker.example/p.png)", "![](https://tracker.example/p.png?q=secret)", "![x](javascript:alert(1))"]) {
    const div = html(`see ${src} here`);
    assert.equal(div.querySelectorAll("img, a").length, 0, src);
    assert.ok((div.textContent ?? "").includes(src), src);
  }
});

test("nothing the parser makes can carry an attribute but the ones we set", () => {
  const div = html("[x](https://example.com/?a=\"><script>) **b** *i* `c`");
  for (const el of div.querySelectorAll("*")) {
    for (const name of el.getAttributeNames()) {
      assert.ok(["href", "target", "rel", "title", "part", "class"].includes(name), `${el.localName} has ${name}`);
    }
  }
});

test("a backslash shows the next mark as itself", () => {
  assert.equal(html("a \\*star\\* and \\`tick\\`").textContent, "a *star* and `tick`");
});

test("unfinished marks stay as typed", () => {
  for (const src of ["a **not closed", "a *not closed", "a `not closed", "a [link](https://example.com", "5 * 3 = 15"]) {
    assert.equal(html(src).textContent, src);
  }
});

test("a deeply nested input does not go on forever", () => {
  const src = "**".repeat(500) + "x" + "**".repeat(500);
  assert.ok(parseInline(src).length > 0);
});

test("a long run of unmatched marks finishes quickly", () => {
  const start = Date.now();
  parseMarkdown("*a ".repeat(4000));
  assert.ok(Date.now() - start < 2000);
});

test("headings stay plain text", () => {
  const div = html("# Not a heading\n\nBody");
  assert.equal(div.querySelectorAll("h1, h2, h3").length, 0);
  assert.ok((div.textContent ?? "").includes("# Not a heading"));
});

test("toMarkdown writes safe Markdown back out", () => {
  assert.equal(toMarkdown("Hello **world** and [site](https://example.com)"), "Hello **world** and [site](https://example.com/)");
  // Image syntax, script links and HTML come out escaped, so a Markdown viewer shows them as text.
  const out = toMarkdown("![x](https://tracker.example/p.png) [a](javascript:alert(1)) <b>hi</b>");
  assert.ok(!/!\[x\]\(/.test(out), out);
  assert.ok(!/(^|[^\\])\[a\]\(/.test(out), out);
  assert.ok(!/<b>/.test(out), out);
  assert.equal(toInlineMarkdown("one\ntwo *x*"), "one two *x*");
});
