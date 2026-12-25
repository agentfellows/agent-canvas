// THROWAWAY, TRIAL ONLY. This is not agent-canvas's renderer (that is RFC
// 0001 step 2). It draws a trial answer as plain HTML so a person can judge
// whether the blocks showed what the task needed, and so overflow at narrow
// widths can be measured. One neutral stylesheet serves all three arms, so
// no arm gets a better look than another.
//
// Every string an agent wrote is set as text (createTextNode / textContent),
// never as markup. The narrow Markdown is turned into elements by hand.

export const CSS = `
:root { color-scheme: light; --text:#1f2430; --muted:#5d6577; --line:#d9dde5; --surface:#fff; --soft:#f4f6fa; --accent:#3b5bdb; --info:#2b6cb0; --success:#2f855a; --warning:#b7791f; --danger:#c53030; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--soft); color: var(--text); font: 15px/1.5 system-ui, sans-serif; }
.canvas { container-type: inline-size; width: 100%; padding: 16px; display: flex; flex-direction: column; gap: 14px; }
.canvas p { margin: 0 0 .5em; } .canvas p:last-child { margin-bottom: 0; }
.canvas ul, .canvas ol { margin: 0 0 .5em; padding-left: 1.3em; }
.canvas code { background: var(--soft); padding: 0 .25em; border-radius: 3px; font-size: .92em; }
.canvas a { color: var(--accent); }
h2.t { font-size: 1.1em; margin: 0 0 8px; }
.section { display: flex; flex-direction: column; gap: 12px; }
.caption { color: var(--muted); font-size: .85em; }
.callout { border-left: 4px solid var(--info); background: var(--surface); padding: 10px 12px; border-radius: 4px; }
.callout.success { border-color: var(--success); } .callout.warning { border-color: var(--warning); } .callout.danger { border-color: var(--danger); }
.callout b.ttl { display: block; margin-bottom: 2px; }
.tags { display: flex; flex-wrap: wrap; gap: 6px; }
.tag { background: #e8ebf3; border-radius: 999px; padding: 1px 10px; font-size: .85em; }
.tag.info { background: #dbeafe; } .tag.success { background: #d3f2e0; } .tag.warning { background: #fdebc8; } .tag.danger { background: #fcd9d9; }
blockquote.hl { margin: 0; border-left: 4px solid var(--warning); background: #fff8e1; padding: 8px 12px; border-radius: 4px; }
blockquote.hl .note { color: var(--muted); font-size: .88em; margin-top: 4px; }
.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; }
.fact { background: var(--surface); border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; }
.fact .v { font-size: 1.25em; font-weight: 600; } .fact .l { color: var(--muted); font-size: .85em; } .fact .h { color: var(--muted); font-size: .8em; }
.tablewrap { overflow-x: auto; background: var(--surface); border: 1px solid var(--line); border-radius: 6px; }
table { border-collapse: collapse; width: 100%; } th, td { padding: 6px 10px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
th { background: var(--soft); font-size: .85em; } td.end, th.end { text-align: right; } td.center, th.center { text-align: center; }
.chart { background: var(--surface); border: 1px solid var(--line); border-radius: 6px; padding: 10px; }
.chart svg { width: 100%; height: auto; display: block; } .chart text { font: 12px system-ui, sans-serif; fill: var(--text); }
.legend { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: .85em; margin-top: 6px; } .sw { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 4px; }
.steps, .miles { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
.item { background: var(--surface); border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; }
.item .row1 { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; } .item .row1 b { flex: 1 1 auto; }
.status { font-size: .78em; text-transform: uppercase; letter-spacing: .04em; padding: 0 8px; border-radius: 999px; background: #e8ebf3; }
.status.done { background: #d3f2e0; } .status.doing { background: #dbeafe; } .status.blocked { background: #fcd9d9; }
.muted { color: var(--muted); font-size: .88em; }
.timeline { list-style: none; margin: 0; padding: 0 0 0 14px; border-left: 2px solid var(--line); display: flex; flex-direction: column; gap: 10px; }
.timeline li { position: relative; } .timeline li::before { content: ""; position: absolute; left: -20px; top: 6px; width: 10px; height: 10px; border-radius: 50%; background: var(--muted); }
.timeline li.info::before { background: var(--info); } .timeline li.success::before { background: var(--success); } .timeline li.warning::before { background: var(--warning); } .timeline li.danger::before { background: var(--danger); }
.timeline .when { font-weight: 600; margin-right: 8px; }
.bar { background: #e8ebf3; border-radius: 999px; height: 10px; overflow: hidden; } .bar > span { display: block; height: 100%; background: var(--accent); }
.decision, .confirm { background: var(--surface); border: 1px solid var(--line); border-radius: 8px; padding: 12px; }
.decision .q, .confirm .q { font-weight: 600; margin-bottom: 8px; }
.options { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; }
.opt { border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; } .opt.rec { border: 2px solid var(--accent); background: #f1f4ff; }
.opt .badge { display: inline-block; background: var(--accent); color: #fff; font-size: .72em; border-radius: 999px; padding: 0 8px; margin-left: 6px; }
.opt ul { margin: 4px 0 0; padding-left: 1.2em; } .opt .pro li::marker { color: var(--success); } .opt .con li::marker { color: var(--danger); }
.why { margin-top: 8px; } button.fake { font: inherit; padding: 5px 14px; border: 1px solid var(--line); background: var(--surface); border-radius: 6px; margin-right: 6px; } button.fake.primary, button.fake.rec { background: var(--accent); color: #fff; border-color: var(--accent); }
.a-row { display: flex; gap: 8px; } .a-row > * { flex: 1 1 auto; min-width: 0; overflow-wrap: break-word; }
.a-row > .tag { flex: none; align-self: flex-start; }
.a-col { display: flex; flex-direction: column; gap: 6px; } .a-col > * { min-width: 0; overflow-wrap: break-word; }
.a-card { background: var(--surface); border: 1px solid var(--line); border-radius: 8px; padding: 10px; }
.a-list { display: flex; flex-direction: column; gap: 6px; } .a-list.h { flex-direction: row; overflow-x: auto; } 
.a-divider { border: 0; border-top: 1px solid var(--line); margin: 4px 0; } .a-divider.v { border-top: 0; border-left: 1px solid var(--line); align-self: stretch; margin: 0 4px; }
.a-tabs .heads { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; } .a-tabs .heads span { padding: 2px 10px; border-bottom: 2px solid transparent; } .a-tabs .heads span.on { border-color: var(--accent); font-weight: 600; }
.a-field { display: flex; flex-direction: column; gap: 2px; } .a-field input, .a-field select { font: inherit; padding: 4px 6px; max-width: 100%; }
.a-ph { border: 1px dashed var(--line); padding: 10px; color: var(--muted); font-size: .85em; text-align: center; }
.small { font-size: .85em; color: var(--muted); }
`;

/**
 * Runs in the page. Written as one self-contained function so its source can
 * be sent to the browser as it stands.
 * @param {HTMLElement} root
 * @param {any} payload The tool input of the final valid answer.
 * @param {"A"|"B"|"C"} arm
 */
export function renderTrial(root, payload, arm) {
  const COLORS = ["#3b5bdb", "#e8590c", "#2f9e44", "#ae3ec9", "#1098ad", "#f08c00"];
  const NS = "http://www.w3.org/2000/svg";

  /** Builds an element; strings become text nodes, so nothing is ever markup. */
  const h = (tag, cls, ...kids) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return el;
  };
  const sv = (tag, attrs = {}, text) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    if (text != null) el.textContent = String(text);
    return el;
  };

  // The narrow Markdown: **bold**, *italic*, `code`, [text](https://link), "- " and "1. " lists.
  const inline = (parent, text) => {
    const re = /\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`|\[(.+?)\]\((https:\/\/[^\s)]+)\)/g;
    let last = 0;
    for (const m of text.matchAll(re)) {
      parent.append(document.createTextNode(text.slice(last, m.index)));
      if (m[1] != null) parent.append(h("strong", "", m[1]));
      else if (m[2] != null) parent.append(h("em", "", m[2]));
      else if (m[3] != null) parent.append(h("code", "", m[3]));
      else {
        const a = h("a", "", m[4]);
        a.href = m[5];
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        parent.append(a);
      }
      last = m.index + m[0].length;
    }
    parent.append(document.createTextNode(text.slice(last)));
    return parent;
  };
  const markdown = (text, cls = "") => {
    const box = h("div", cls);
    let list = null;
    let para = null;
    for (const line of String(text ?? "").split("\n")) {
      const bullet = line.match(/^\s*[-*]\s+(.*)/);
      const numbered = line.match(/^\s*\d+[.)]\s+(.*)/);
      if (bullet || numbered) {
        para = null;
        const tag = bullet ? "ul" : "ol";
        if (!list || list.tagName.toLowerCase() !== tag) box.append((list = h(tag)));
        list.append(inline(h("li"), (bullet || numbered)[1]));
      } else if (line.trim() === "") {
        list = null;
        para = null;
      } else {
        list = null;
        if (!para) box.append((para = h("p")));
        else para.append(document.createElement("br"));
        inline(para, line.trim());
      }
    }
    return box;
  };

  const fmt = (v, format) => {
    if (v == null) return "";
    if (typeof v !== "number") return String(v);
    if (format === "currency") return v.toLocaleString("en", { maximumFractionDigits: 2 });
    if (format === "percent") return `${v}%`;
    if (format === "number") return v.toLocaleString("en");
    return String(v);
  };
  const num = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString("en") : String(Math.round(v * 100) / 100));

  // ------------------------------------------------------------ our blocks
  const chart = (b) => {
    const wrap = h("div", "chart");
    const series = b.series ?? [];
    const unit = b.unit ? ` ${b.unit}` : "";
    const labels = [...new Set(series.flatMap((s) => (s.points ?? []).map((p) => p.label)))];
    const value = (s, l) => (s.points ?? []).find((p) => p.label === l)?.value;
    const all = series.flatMap((s) => (s.points ?? []).map((p) => p.value));
    const max = Math.max(1e-9, ...all, 0);
    if (b.kind === "donut") {
      const pts = series[0]?.points ?? [];
      const total = pts.reduce((n, p) => n + Math.max(0, p.value), 0) || 1;
      const svg = sv("svg", { viewBox: "0 0 200 200", role: "img" });
      let offset = 0;
      const C = 2 * Math.PI * 70;
      pts.forEach((p, i) => {
        const len = (Math.max(0, p.value) / total) * C;
        svg.append(sv("circle", { cx: 100, cy: 100, r: 70, fill: "none", stroke: COLORS[i % COLORS.length], "stroke-width": 36, "stroke-dasharray": `${len} ${C - len}`, "stroke-dashoffset": -offset, transform: "rotate(-90 100 100)" }));
        offset += len;
      });
      svg.style.maxWidth = "220px";
      wrap.append(svg, h("div", "legend", pts.map((p, i) => h("span", "", h("i", "sw"), `${p.label}: ${num(p.value)}${unit}`)).map((el, i) => { el.firstChild.style.background = COLORS[i % COLORS.length]; return el; })));
    } else if (b.kind === "bar") {
      const rowH = 22 * Math.max(1, series.length) + 10;
      const W = 600;
      const labelW = 150;
      const svg = sv("svg", { viewBox: `0 0 ${W} ${labels.length * rowH + 6}`, role: "img" });
      labels.forEach((l, i) => {
        svg.append(sv("text", { x: 0, y: i * rowH + 16 }, l.length > 22 ? l.slice(0, 21) + "…" : l));
        series.forEach((s, j) => {
          const v = value(s, l);
          if (v == null) return;
          const w = Math.max(1, ((W - labelW - 90) * Math.max(0, v)) / max);
          svg.append(sv("rect", { x: labelW, y: i * rowH + 2 + j * 22, width: w, height: 18, fill: COLORS[j % COLORS.length], rx: 2 }));
          svg.append(sv("text", { x: labelW + w + 6, y: i * rowH + 16 + j * 22 }, `${num(v)}${unit}`));
        });
      });
      wrap.append(svg);
    } else {
      const W = 600, H = 220, pad = 36;
      const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" });
      const xs = (i) => pad + (labels.length < 2 ? (W - 2 * pad) / 2 : (i * (W - 2 * pad)) / (labels.length - 1));
      const ys = (v) => H - pad - ((H - 2 * pad) * v) / max;
      svg.append(sv("line", { x1: pad, y1: H - pad, x2: W - pad, y2: H - pad, stroke: "#999" }));
      svg.append(sv("text", { x: 2, y: 14 }, `${num(max)}${unit}`));
      series.forEach((s, j) => {
        const pts = labels.map((l, i) => [xs(i), value(s, l)]).filter(([, v]) => v != null);
        const line = pts.map(([x, v]) => `${x},${ys(v)}`).join(" ");
        if (b.kind === "area" && pts.length) svg.append(sv("polygon", { points: `${pts[0][0]},${H - pad} ${line} ${pts.at(-1)[0]},${H - pad}`, fill: COLORS[j % COLORS.length], opacity: 0.2 }));
        svg.append(sv("polyline", { points: line, fill: "none", stroke: COLORS[j % COLORS.length], "stroke-width": 2 }));
        pts.forEach(([x, v]) => svg.append(sv("circle", { cx: x, cy: ys(v), r: 3, fill: COLORS[j % COLORS.length] })));
      });
      const step = Math.ceil(labels.length / 6);
      labels.forEach((l, i) => i % step === 0 && svg.append(sv("text", { x: xs(i), y: H - 12, "text-anchor": "middle" }, l.length > 12 ? l.slice(0, 11) + "…" : l)));
      wrap.append(svg);
    }
    if (series.length > 1 && b.kind !== "donut") {
      const legend = h("div", "legend", series.map((s) => h("span", "", h("i", "sw"), s.name)));
      [...legend.children].forEach((el, i) => (el.firstChild.style.background = COLORS[i % COLORS.length]));
      wrap.append(legend);
    }
    if (b.caption) wrap.append(h("div", "caption", b.caption));
    return wrap;
  };

  const status = (s) => h("span", `status ${s ?? "todo"}`, s ?? "todo");

  const ours = {
    Section: (b, kids) => h("section", "section", b.title ? h("h2", "t", b.title) : null, kids),
    Text: (b) => markdown(b.text),
    Callout: (b) => h("div", `callout ${b.tone}`, b.title ? h("b", "ttl", b.title) : null, markdown(b.text)),
    Tags: (b) => h("div", "tags", (b.items ?? []).map((t) => h("span", `tag ${t.tone ?? ""}`, t.label))),
    Highlight: (b) => h("blockquote", "hl", markdown(b.text), b.note ? h("div", "note", b.note) : null),
    KeyFacts: (b) => h("div", "facts", (b.items ?? []).map((f) => h("div", "fact", h("div", "v", f.value), h("div", "l", f.label), f.hint ? h("div", "h", f.hint) : null))),
    Table: (b) => {
      const cols = b.columns ?? [];
      const table = h("table", "", b.caption ? h("caption", "caption", b.caption) : null,
        h("thead", "", h("tr", "", cols.map((c) => h("th", c.align ?? "", c.label)))),
        h("tbody", "", (b.rows ?? []).map((r) => h("tr", "", cols.map((c) => h("td", c.align ?? "", fmt(r?.[c.key], c.format)))))));
      return h("div", "tablewrap", table);
    },
    Chart: chart,
    Steps: (b) => h("ol", "steps", (b.items ?? []).map((s) => h("li", "item", h("div", "row1", h("b", "", s.title), s.owner ? h("span", "muted", s.owner) : null, status(s.status)), s.detail ? h("div", "muted", s.detail) : null))),
    Timeline: (b) => h("ol", "timeline", (b.events ?? []).map((e) => h("li", e.tone ?? "", h("span", "when", e.when), h("b", "", e.title), e.detail ? h("div", "muted", e.detail) : null))),
    Milestones: (b) => h("ol", "miles", (b.items ?? []).map((m) => h("li", "item", h("div", "row1", h("b", "", m.title), m.due ? h("span", "muted", `due ${m.due}`) : null, status(m.status)), m.deliverables?.length ? h("ul", "muted", m.deliverables.map((d) => h("li", "", d))) : null))),
    Progress: (b) => {
      const max = b.max ?? 100;
      const bar = h("span");
      bar.style.width = `${Math.min(100, (100 * b.value) / max)}%`;
      return h("div", "", h("div", "row1", `${b.label}: ${num(b.value)} of ${num(max)}`), h("div", "bar", bar));
    },
    Decision: (b) =>
      h("div", "decision", h("div", "q", b.question),
        h("div", "options", (b.options ?? []).map((o) => h("div", `opt ${o.id === b.recommended ? "rec" : ""}`,
          h("b", "", o.title), o.id === b.recommended ? h("span", "badge", "Recommended") : null,
          o.summary ? h("div", "muted", o.summary) : null,
          o.pros?.length ? h("ul", "pro", o.pros.map((p) => h("li", "", p))) : null,
          o.cons?.length ? h("ul", "con", o.cons.map((p) => h("li", "", p))) : null))),
        h("div", "why", h("b", "", "Why: "), b.why)),
    Confirm: (b) =>
      h("div", "confirm", h("div", "q", b.question), b.consequence ? h("div", "muted", b.consequence) : null,
        h("div", "", h("button", `fake ${b.recommended === "proceed" ? "rec" : ""}`, "Proceed"), h("button", `fake ${b.recommended === "stop" ? "rec" : ""}`, "Stop"), h("span", "small", `Recommended: ${b.recommended}`))),
  };

  // ------------------------------------------------- A2UI's basic catalog
  const model = payload.dataModel ?? {};
  const lookup = (path, scope) => {
    if (typeof path !== "string") return undefined;
    const parts = path.split("/").filter(Boolean);
    let cur = path.startsWith("/") ? model : scope;
    for (const p of parts) cur = cur == null ? undefined : cur[p];
    return cur;
  };
  const resolve = (v, scope) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      if ("@path" in v) return lookup(v["@path"], scope);
      if ("@call" in v) {
        if (v["@call"] === "formatString") return String(resolve(v.args?.value, scope) ?? "").replace(/\$\{([^}]+)\}/g, (_, e) => String(lookup(e.trim(), scope) ?? ""));
        return `[${v["@call"]}]`;
      }
    }
    return v;
  };
  const basic = {
    Text: (c, s) => { const el = markdown(resolve(c.text, s)); if (c.variant === "caption") el.classList.add("caption"); return el; },
    Image: (c, s) => h("div", "a-ph", `[image] ${resolve(c.description, s) ?? ""}`),
    Icon: (c) => h("span", "tag", c.name?.["@path"] ? "icon" : `[${c.name}]`),
    Video: () => h("div", "a-ph", "[video]"),
    AudioPlayer: (c, s) => h("div", "a-ph", `[audio] ${resolve(c.description, s) ?? ""}`),
    Divider: (c) => h("hr", `a-divider ${c.axis === "vertical" ? "v" : ""}`),
    TextField: (c, s) => { const i = h("input"); i.disabled = true; i.value = String(resolve(c.value, s) ?? ""); i.placeholder = String(resolve(c.placeholder, s) ?? ""); return h("label", "a-field", h("span", "small", resolve(c.label, s)), i); },
    CheckBox: (c, s) => { const i = h("input"); i.type = "checkbox"; i.disabled = true; i.checked = !!resolve(c.value, s); return h("label", "", i, " ", resolve(c.label, s)); },
    ChoicePicker: (c, s) => h("div", "a-field", h("span", "small", resolve(c.label, s)), (c.options ?? []).map((o) => { const i = h("input"); i.type = c.variant === "mutuallyExclusive" ? "radio" : "checkbox"; i.disabled = true; return h("label", "", i, " ", resolve(o.label, s)); })),
    Slider: (c, s) => { const i = h("input"); i.type = "range"; i.disabled = true; i.min = c.min ?? 0; i.max = c.max ?? 100; i.value = resolve(c.value, s) ?? 0; return h("label", "a-field", h("span", "small", `${resolve(c.label, s) ?? ""} ${resolve(c.value, s) ?? ""}`), i); },
    DateTimeInput: (c, s) => { const i = h("input"); i.disabled = true; i.value = String(resolve(c.value, s) ?? ""); return h("label", "a-field", h("span", "small", resolve(c.label, s)), i); },
  };

  // --------------------------------------------------------------- walking
  const byId = new Map((payload.components ?? []).map((c) => [c.id, c]));
  const drawFlat = (id, scope, path) => {
    const c = byId.get(id);
    if (!c) return h("div", "a-ph", `[missing ${id}]`);
    if (path.includes(id) || path.length > 40) return h("div", "a-ph", "[cycle]");
    const next = [...path, id];
    const kids = (list) => {
      if (Array.isArray(list)) return list.map((k) => drawFlat(k, scope, next));
      if (list && typeof list === "object") {
        const items = lookup(list.path, scope);
        return (Array.isArray(items) ? items : Object.values(items ?? {})).map((item) => drawFlat(list.componentId, item, next));
      }
      return [];
    };
    const one = (child) => (child ? drawFlat(child, scope, next) : null);
    switch (c.component) {
      // Our result catalog, flat.
      case "Section": return ours.Section(c, kids(c.children));
      // A2UI basic layout.
      case "Row": { const el = h("div", "a-row", kids(c.children)); if (c.justify === "spaceBetween") el.style.justifyContent = "space-between"; if (c.justify === "center") el.style.justifyContent = "center"; if (c.align === "center") el.style.alignItems = "center"; return el; }
      case "Column": return h("div", "a-col", kids(c.children));
      case "List": return h("div", `a-list ${c.direction === "horizontal" ? "h" : ""}`, kids(c.children));
      case "Card": return h("div", "a-card", one(c.child));
      case "Tabs": return h("div", "a-tabs", h("div", "heads", (c.tabs ?? []).map((t, i) => h("span", i === 0 ? "on" : "", resolve(t.title, scope)))), one(c.tabs?.[0]?.child));
      case "Modal": return one(c.trigger);
      case "Button": { const b = h("button", `fake ${c.variant === "primary" ? "primary" : ""}`, one(c.child)); return b; }
      default: {
        const fn = basic[c.component] ?? ours[c.component];
        if (!fn) return h("div", "a-ph", `[unknown ${c.component}]`);
        return fn(c, scope);
      }
    }
  };
  const drawNested = (b, depth) => {
    if (depth > 20) return h("div", "a-ph", "[too deep]");
    const fn = ours[b.component];
    if (!fn) return h("div", "a-ph", `[unknown ${b.component}]`);
    return b.component === "Section" ? fn(b, (b.children ?? []).map((k) => drawNested(k, depth + 1))) : fn(b);
  };

  if (arm === "B") for (const b of payload.blocks ?? []) root.append(drawNested(b, 0));
  else root.append(drawFlat("root", null, []));
}

/** Reports horizontal overflow. Runs in the page. */
export function measureOverflow() {
  const offenders = [];
  let worst = 0;
  for (const el of document.querySelectorAll(".canvas, .canvas *")) {
    if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") continue;
    const extra = el.scrollWidth - el.clientWidth;
    if (extra > 1 && el.clientWidth > 0) {
      worst = Math.max(worst, extra);
      if (offenders.length < 3) offenders.push(`${el.tagName.toLowerCase()}.${el.className}`.slice(0, 50));
    }
  }
  const page = document.documentElement.scrollWidth > window.innerWidth + 1;
  return { any: offenders.length > 0 || page, page, worst, offenders };
}

/** A whole page for one answer. The payload is embedded as JSON with `<` escaped. */
export function pageHtml(payload, arm) {
  const data = JSON.stringify(payload).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${CSS}</style></head><body><div class="canvas" id="canvas"></div><script>${renderTrial.toString()}\n${measureOverflow.toString()}\nrenderTrial(document.getElementById("canvas"), ${data}, ${JSON.stringify(arm)});</script></body></html>`;
}
