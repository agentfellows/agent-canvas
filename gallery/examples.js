// Extra gallery entries made by hand, in the nested form an agent writes
// through `show`. They cover what the catalog's own examples and the trial's
// answers do not: every chart kind, a wide table, hostile strings, long
// words, a choice already made, and an answer still arriving.

/**
 * @typedef {object} Extra
 * @property {string} id
 * @property {string} title
 * @property {{ blocks: any[] }} [show] A nested answer.
 * @property {any[]} [messages] Or A2UI messages, as sent.
 * @property {Array<[string, string]>} [settle] Choices already made: [block id, choice].
 */

const SALES = [
  { label: "Jan", value: 12400 },
  { label: "Feb", value: 15800 },
  { label: "Mar", value: 14200 },
  { label: "Apr", value: 18900 },
  { label: "May", value: 21300 },
  { label: "Jun", value: 19700 },
];

/** @type {Extra[]} */
export const EXTRAS = [
  {
    id: "extra-charts",
    title: "Every chart kind",
    show: {
      blocks: [
        {
          component: "Section",
          title: "Revenue by month",
          children: [
            { component: "Chart", kind: "bar", unit: "USD", caption: "Bars, one series", series: [{ name: "Revenue", points: SALES }] },
            {
              component: "Chart",
              kind: "bar",
              unit: "USD",
              caption: "Bars, two series, with a loss",
              series: [
                { name: "2025", points: [{ label: "Q1", value: 42000 }, { label: "Q2", value: 51000 }, { label: "Q3", value: -6000 }] },
                { name: "2026", points: [{ label: "Q1", value: 47000 }, { label: "Q2", value: 56000 }, { label: "Q3", value: 12000 }] },
              ],
            },
            { component: "Chart", kind: "line", unit: "USD", caption: "A line", series: [{ name: "Revenue", points: SALES }] },
            {
              component: "Chart",
              kind: "line",
              unit: "ms",
              caption: "Two lines",
              series: [
                { name: "p50", points: [{ label: "Mon", value: 120 }, { label: "Tue", value: 135 }, { label: "Wed", value: 128 }, { label: "Thu", value: 190 }, { label: "Fri", value: 150 }] },
                { name: "p95", points: [{ label: "Mon", value: 340 }, { label: "Tue", value: 380 }, { label: "Wed", value: 360 }, { label: "Thu", value: 610 }, { label: "Fri", value: 420 }] },
              ],
            },
            { component: "Chart", kind: "area", unit: "users", caption: "An area", series: [{ name: "Active users", points: [{ label: "Week 1", value: 320 }, { label: "Week 2", value: 410 }, { label: "Week 3", value: 460 }, { label: "Week 4", value: 590 }] }] },
            {
              component: "Chart",
              kind: "donut",
              unit: "USD",
              caption: "A donut",
              series: [{ name: "Spend", points: [{ label: "Hosting", value: 4200 }, { label: "People", value: 18000 }, { label: "Tools", value: 2600 }, { label: "Travel", value: 1900 }] }],
            },
          ],
        },
      ],
    },
  },
  {
    id: "extra-wide-table",
    title: "A wide table",
    show: {
      blocks: [
        {
          component: "Table",
          caption: "Quarterly figures by region",
          columns: [
            { key: "region", label: "Region" },
            { key: "q1", label: "Q1 revenue", align: "end", format: "currency" },
            { key: "q2", label: "Q2 revenue", align: "end", format: "currency" },
            { key: "q3", label: "Q3 revenue", align: "end", format: "currency" },
            { key: "growth", label: "Growth", align: "end", format: "percent" },
            { key: "owner", label: "Account owner" },
            { key: "renewed", label: "Renewed" },
            { key: "date", label: "Last review", format: "date" },
          ],
          rows: [
            { region: "North America", q1: 1240000, q2: 1310000, q3: 1405000, growth: 13.3, owner: "Priya Raman", renewed: true, date: "2026-10-04" },
            { region: "Europe", q1: 880000, q2: 905500, q3: 960250.5, growth: 9.1, owner: "Jonas Weber", renewed: true, date: "2026-10-11" },
            { region: "Asia Pacific", q1: 640000, q2: 702000, q3: 811000, growth: 26.7, owner: "Mei Tanaka", renewed: false, date: "2026-09-29" },
            { region: "Latin America", q1: 210000, q2: 198000, q3: 231000, growth: 10, owner: "Lucía Fernández", renewed: true, date: null },
          ],
        },
      ],
    },
  },
  {
    id: "extra-long-words",
    title: "Long words in a narrow space",
    show: {
      blocks: [
        { component: "Callout", tone: "info", title: "Supercalifragilisticexpialidocious_and_then_some_more_unbroken_characters", text: "See https://example.com/a/very/long/path/that/never/ends/and/keeps/going/and/going/and/going/forever?with=query&and=more#fragment for details, or the path /var/lib/some-service/data/2026/12/25/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.log" },
        { component: "KeyFacts", items: [{ label: "A_label_without_any_spaces_at_all_that_is_long", value: "1234567890123456789012345678901234567890", hint: "hint_hint_hint_hint_hint_hint_hint_hint_hint_hint" }, { label: "Short", value: "7" }] },
        { component: "Tags", items: [{ label: "an_extremely_long_tag_label_with_no_spaces_in_it_whatsoever" }, { label: "ok", tone: "success" }] },
        { component: "Text", text: "A `very_long_inline_code_identifier_that_would_normally_not_wrap_at_all_in_a_narrow_pane` and a [link with a long host](https://a-really-long-subdomain-name.another-long-label.example.com/path)." },
      ],
    },
  },
  {
    id: "extra-hostile",
    title: "Hostile strings, shown as text",
    show: {
      blocks: [
        {
          component: "Section",
          title: "Strings that try to be markup <img src=x onerror=\"window.__pwned=1\">",
          children: [
            {
              component: "Text",
              text: "<img src=x onerror=\"window.__pwned=1\"> and <script>window.__pwned=1</script> and <b>bold?</b>\n\n[click me](javascript:window.__pwned=1)\n\n[data link](data:text/html,<script>window.__pwned=1</script>)\n\n[plain http](http://example.com/insecure)\n\n![tracking pixel](https://tracker.example/p.png?secret=1)\n\nA real [link to the docs](https://example.com/docs) shows its address.\n\n- <iframe src=\"https://evil.example\"></iframe>\n- `<style>*{display:none}</style>`\n- **<svg onload=\"window.__pwned=1\">**",
            },
            { component: "Callout", tone: "danger", title: "<h1>Title</h1>", text: "<a href=\"javascript:window.__pwned=1\">not a link</a>" },
            { component: "Tags", items: [{ label: "<img src=x onerror=window.__pwned=1>", tone: "warning" }] },
            { component: "KeyFacts", items: [{ label: "<b>label</b>", value: "<i>value</i>", hint: "<u>hint</u>" }] },
            { component: "Highlight", text: "<script>window.__pwned=1</script>", note: "<img src=x onerror=window.__pwned=1>" },
            {
              component: "Table",
              caption: "<style>body{display:none}</style>",
              columns: [{ key: "a", label: "<b>A</b>" }, { key: "b", label: "B" }],
              rows: [{ a: "<img src=x onerror=window.__pwned=1>", b: "<script>window.__pwned=1</script>" }],
            },
            {
              component: "Decision",
              question: "Pick <svg onload=window.__pwned=1>?",
              options: [
                { id: "a", title: "<img src=x onerror=window.__pwned=1>", summary: "<b>sum</b>", pros: ["<i>pro</i>"], cons: ["<u>con</u>"] },
                { id: "b", title: "Option B" },
              ],
              recommended: "a",
              why: "<script>window.__pwned=1</script>",
            },
          ],
        },
      ],
    },
  },
  {
    id: "extra-settled",
    title: "Choices already made",
    show: {
      blocks: [
        {
          component: "Decision",
          question: "Which database should the app use?",
          options: [
            { id: "pg", title: "Postgres", summary: "The database you already run.", pros: ["Nothing new to operate"], cons: ["Slower at very high volume"] },
            { id: "sqlite", title: "SQLite", summary: "A file next to the app.", pros: ["No server at all"], cons: ["One writer at a time"] },
          ],
          recommended: "pg",
          why: "Your volume is low, and one less service is one less thing to run.",
        },
        { component: "Confirm", question: "Deploy to production now?", consequence: "Customers see the change within a minute.", recommended: "stop" },
      ],
    },
    settle: [["decision_1", "sqlite"], ["confirm_2", "proceed"]],
  },
  {
    id: "extra-streaming",
    title: "Still arriving: one block not sent yet",
    messages: [
      { version: "v1.0", createSurface: { surfaceId: "stream", catalogId: "https://agentfellows.dev/canvas/catalogs/results/v2/catalog.json" } },
      {
        version: "v1.0",
        updateComponents: {
          surfaceId: "stream",
          components: [
            { id: "root", component: "Section", title: "Incident summary", children: ["intro", "timeline_late"] },
            { id: "intro", component: "Text", text: "The first block has arrived. The next one is still on its way." },
          ],
        },
      },
    ],
  },
  {
    id: "extra-nested",
    title: "Sections inside sections, and a long timeline",
    show: {
      blocks: [
        {
          component: "Section",
          title: "Launch review",
          children: [
            {
              component: "Section",
              title: "What happened",
              children: [
                {
                  component: "Timeline",
                  events: [
                    { when: "08:00", title: "Deploy starts" },
                    { when: "08:12", title: "Error rate climbs", detail: "5xx responses went from 0.1% to 4%.", tone: "warning" },
                    { when: "08:20", title: "Pages go out", tone: "danger" },
                    { when: "08:31", title: "Rollback begins" },
                    { when: "08:44", title: "Rollback done", detail: "All regions are back on the previous release.", tone: "success" },
                    { when: "09:15", title: "Review scheduled", tone: "info" },
                  ],
                },
              ],
            },
            { component: "Section", title: "What we do next", children: [{ component: "Steps", items: [{ title: "Write the post-mortem", status: "doing", owner: "Sam" }, { title: "Add a canary stage", status: "todo" }, { title: "Fix the cache key", status: "done", detail: "Merged in **#412**." }, { title: "Wait for the vendor", status: "blocked", owner: "Ana" }] }, { component: "Progress", label: "Actions finished", value: 1, max: 4 }] },
          ],
        },
      ],
    },
  },
  {
    id: "extra-tones",
    title: "Every tone, tag and status",
    show: {
      blocks: [
        { component: "Callout", tone: "info", title: "Info", text: "Something worth knowing." },
        { component: "Callout", tone: "success", title: "Success", text: "It worked, and **all tests pass**." },
        { component: "Callout", tone: "warning", title: "Warning", text: "A risk to weigh before going on." },
        { component: "Callout", tone: "danger", title: "Danger", text: "This blocks the release." },
        { component: "Tags", items: [{ label: "neutral" }, { label: "info", tone: "info" }, { label: "success", tone: "success" }, { label: "warning", tone: "warning" }, { label: "danger", tone: "danger" }] },
        { component: "Milestones", items: [{ title: "Done", due: "March 3", status: "done", deliverables: ["A", "B"] }, { title: "Doing", due: "March 10", status: "doing" }, { title: "To do", status: "todo" }, { title: "Blocked", due: "March 24", status: "blocked", deliverables: ["Waiting on legal"] }] },
        { component: "Highlight", text: "ERROR pool exhausted: 0 of 20 connections free", note: "The first sign of the outage." },
        { component: "Progress", label: "Tests passing", value: 182, max: 200 },
        { component: "Progress", label: "Upload", value: 100 },
      ],
    },
  },
];
