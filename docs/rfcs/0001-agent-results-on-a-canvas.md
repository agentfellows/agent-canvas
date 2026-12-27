# RFC 0001: Agent results on a canvas

- **Status:** Accepted, 2026-12-25, after the trial (section 7). Step 4 built, 2026-12-27 (see Implementation status)
- **Created:** 2026-12-25
- **Part:** catalog, renderer, agent kit, integration
- **Related:** [A2UI 1.0](https://a2ui.org/specification/v1.0-a2ui/) (the protocol this speaks); AgentFellows [control-plane RFC 0015](https://github.com/agentfellows/agentfellows/blob/main/control-plane/docs/rfcs/0015-runs-as-ag-ui-events.md) (runs as AG-UI events) and [RFC 0050](https://github.com/agentfellows/agentfellows/blob/main/control-plane/docs/rfcs/0050-no-send-after-outside-content.md) (outside content)

## Summary

An application that offers people a workspace with an agent, such as a chat window, usually shows the agent's answers as text. Many answers are really something else: a decision between three options with a recommendation, a plan broken into milestones, a timeline of what happened, a comparison, a checklist with a warning and a question about whether to go on. agent-canvas lets the agent say which of these it means, in a small catalog of blocks, and draws them in the application's own theme, inside whatever space the application gives it.

The agent sends data only, never HTML, styles or scripts. The application chooses the look through a theme of CSS custom properties, and each block lays itself out for the width of its container. Every answer also has a plain-text form, so nothing is ever blank. The messages are [A2UI](https://a2ui.org), the open protocol for agent-driven interfaces, with agent-canvas's catalog in place of A2UI's basic one.

This RFC sets out the catalog's first blocks, the renderer, the kit that makes agents use the blocks reliably, how a person's choice goes back to the agent, how AgentFellows brings it in, and a trial that settles the one large open question before anything is built.

## Motivation

Text is a poor fit for many agent answers. A decision written as three paragraphs hides the recommendation and gives the person no clear way to answer. A plan written as a long list loses its milestones and its dates. A comparison of five options is easier to read as a table, and a trend is easier to see as a chart.

The usual ways out each cost something:

- **Designing a screen for each kind of answer** gives a good result for that answer and nothing for the next one. An application that hosts many agents cannot keep up.
- **Letting the agent write HTML** gives freedom, and with it pages in every style, layouts that break in a narrow pane, and a real risk: an agent that read a stranger's web page can carry that stranger's words into the page as markup. Running the HTML in a sandboxed frame contains the risk and still leaves the look to the agent.
- **Markdown** reads well and has no way to ask a question, mark a recommendation, or draw a chart.

What applications need is a middle path: the agent says what it means in a fixed vocabulary, and the application draws it its own way. The industry has arrived there too. A2UI, from Google and now an open project, sends interfaces as JSON in an approved catalog and leaves styling to the application; its 1.0 removed the last theme properties an agent could set. Vercel's json-render does the same for an application's own React components. What none of them offers yet is a catalog made for agents' *results* (decisions, plans, timelines, findings), a renderer whose look any application can change with a theme, and a kit that gets agents to answer this way reliably. That is what agent-canvas adds.

## Words used here

- **Canvas:** the area an application gives agent-canvas to draw one agent's answers in. In A2UI terms, a surface.
- **Block:** one element of the catalog, such as a decision or a timeline. In A2UI terms, a component of a custom catalog.
- **Host:** the application that shows the canvas and owns its theme.
- **Theme:** the values of the canvas's CSS custom properties: colours, fonts, corners and spacing.
- **Text form:** the plain-text version of an answer, in Markdown.

## Design

### 1. The messages are A2UI

An answer is one A2UI surface. The agent side sends `createSurface` with agent-canvas's catalog ID, then `updateComponents` with the blocks, and `deleteSurface` when the host drops it. The person's choices come back as A2UI `action` messages. Any transport A2UI supports carries them: AG-UI, MCP, server-sent events or plain JSON lines.

Speaking A2UI means agent-canvas's catalog can sit beside other A2UI catalogs (1.0 lets one surface mix catalogs per component), A2UI's agent SDKs can check its messages, and a host that already renders A2UI needs only the catalog's renderer.

### 2. The catalog's first blocks

The blocks are named for what they mean. Each is a JSON Schema in the catalog, with A2UI's `component` discriminator. The first version holds these:

| Block | What it shows | Its main properties |
|---|---|---|
| `Section` | A titled group of blocks | `title`, `children` |
| `Text` | Prose, with bold, italic, inline code, lists and links | `text` |
| `Callout` | A note to notice | `tone` (`info`, `success`, `warning`, `danger`), `title`, `text` |
| `Tags` | Short labels | `items` of `label` and `tone` |
| `Highlight` | A passage worth marking, with a note | `text`, `note` |
| `KeyFacts` | A few labelled values | `items` of `label`, `value`, `hint` |
| `Table` | Rows and columns | `columns` (`key`, `label`, `align`, `format`), `rows`, `caption` |
| `Chart` | Numbers as a picture | `kind` (`bar`, `line`, `area`, `donut`), `series` of named points, `unit`, `caption` |
| `Steps` | Things to do, in order | `items` of `title`, `detail`, `status` (`todo`, `doing`, `done`, `blocked`), `owner` |
| `Timeline` | What happened, or will, when | `events` of `when`, `title`, `detail`, `tone` |
| `Milestones` | A plan broken into stages | `items` of `title`, `due`, `deliverables`, `status` |
| `Progress` | How far something has come | `label`, `value`, `max` |
| `Decision` | A choice for the person, with the agent's recommendation | `question`, `options` (`id`, `title`, `summary`, `pros`, `cons`), `recommended`, `why` |
| `Confirm` | A question about whether to go on | `question`, `consequence`, `recommended` (`proceed` or `stop`) |

Fourteen blocks is deliberately few. A2UI's and LangChain's guidance agree that a smaller catalog gives better answers, and each block here maps to a kind of answer seen often in agent work. A block is added in a later version only when a real answer needs it and no block can say it.

Text inside blocks is a narrow Markdown: emphasis, inline code, lists and `https` links. Headings come from `Section`, tables from `Table`, and images are left out of this version (see Security).

The catalog also carries A2UI's `instructions`: a page that tells an agent when to use each block, with a short example of each. Agent SDKs add it to the prompt.

### 3. The renderer

The renderer is a set of web components, so it works in React, Vue, Svelte, a plain page or a desktop shell, with no framework of its own.

```html
<agent-canvas></agent-canvas> <!-- dark by default; theme="light" or "follow-page" -->
<script type="module">
  import "agent-canvas/canvas.js";
  const canvas = document.querySelector("agent-canvas");
  canvas.receive(message); // each A2UI message, as it arrives
  canvas.addEventListener("canvas-action", (e) => sendToAgent(e.detail));
</script>
```

- **Themes.** Every colour, font, corner radius and space comes from a CSS custom property, such as `--canvas-text`, `--canvas-surface`, `--canvas-accent`, `--canvas-warning` or `--canvas-radius`. A theme is a stylesheet that sets them. The renderer ships three. The default, `dark`, and its partner `light` are the look of agentfellows.dev: near-black and white with soft greys, serif headings, and five muted accents that each have one job. `follow-page` takes the page's own font and colours. A host that wants other colours sets the tokens listed in `renderer/theme.js`. Custom properties reach inside the components' shadow DOM, and each part of a block is exposed with `::part` for hosts that want to restyle more.
- **Fitting the container.** The canvas is a CSS container, and each block lays itself out with `@container` queries against the width it is given. A timeline runs across a wide canvas and down a narrow one; a table becomes a list of labelled rows in a narrow chat pane; a chart's SVG scales to its width.
- **Streaming.** Blocks appear as their messages arrive, with a placeholder for a child not yet sent, as A2UI asks of renderers. A screen reader hears new blocks through a polite live region.
- **Accessible by default.** Real tables, ordered lists and buttons; keyboard focus on decisions; chart colours from the theme's palette with labels on the marks, so colour is never the only key; motion only when the person has not asked for less.
- **The text form.** `toText(messages)` gives the answer as Markdown, for logs, email, notifications, an application without the renderer, and the agent's own history.

- **A React layer.** For a TypeScript React app there is a thin component over the same element, `AgentCanvas` in `@agentfellows/canvas/react`, written without JSX or a build step. It takes `messages` (or a nested `answer`), a `theme`, `onChoice`, `settled`, `className`, `style` and a `ref`, and it renders the bare tag on a server, so importing it in Next.js is safe. Its types come from the JSDoc comments, and `<agent-canvas>` type-checks in JSX too. React stays an optional peer dependency, and the renderer stays one web component with no knowledge of React.

The renderer never puts an agent's string into the page as markup: text is set as text, and the narrow Markdown is turned into elements by a small parser of its own.

### 4. Getting agents to answer this way

Three layers, each catching what the one before misses.

1. **A tool with a schema.** The kit offers the agent one tool, `show`, whose input is the answer's blocks as nested JSON. Nested JSON is what models write most reliably; the kit turns it into A2UI's flat list of components with IDs. Where a model's provider can hold output to a schema, the schema is the catalog's.
2. **Instructions with examples.** The catalog's instructions say when each block fits ("a choice the person must make: `Decision`, with your recommendation and why"), and when plain `Text` is better.
3. **Check, repair, fall back.** The kit checks each `show` call against the catalog. A call that fails gets its errors back as the tool's answer, once, so the agent can correct it. A second failure shows the agent's words as a `Text` block. The person never sees a broken or empty canvas.

The kit is a JavaScript module for applications that call models themselves, and an MCP server (`agent-canvas mcp`) for any agent that speaks MCP, so Claude Code, OpenCode, goose and others can draw on a canvas with no change of their own. The server also opens the **canvas window**, a small local page where a person sees the agent's canvases and answers its questions.

### 5. Choices that go back to the agent

`Decision` and `Confirm` are the catalog's interactive blocks. The recommended option is marked and selected, and nothing is sent until the person chooses. Their choice leaves as an A2UI `action`, named `decide` or `confirm`, carrying the block's ID and the option's ID. The host decides what an action does; usually it becomes the agent's next message, written by the kit: "You asked: Which database should the app use? The person chose: Postgres (your recommendation)."

A run of decisions taken one by one is the agent sending one `Decision` at a time and waiting for each answer. Once decided, a block stays on the canvas showing the choice, so the conversation keeps its record.

### 6. Bringing it into AgentFellows

AgentFellows will bring agent-canvas in through its public API, as any application would, in an RFC of its own. In outline:

- An agent setting turns the canvas on: its runs are given `show` and the catalog's instructions.
- The gateway checks `show` calls against the catalog's schema, as it checks every tool call.
- The A2UI messages are kept with the run and streamed with its AG-UI events (control-plane RFC 0015), so an application's chat window receives them live through the SDK.
- A person's choice is posted back by the application and wakes the run with the kit's message, the way an approval's decision wakes it today.
- The console shows a run's canvas read-only, with the renderer and the console's own theme.

### 7. A trial before building

The large open question is whether a catalog of result blocks beats A2UI's basic catalog, whose blocks are layout pieces (`Row`, `Column`, `Card`, `Text`, `Button` and others) the agent arranges itself. A semantic catalog should need fewer tokens, be valid more often, and stay readable in narrow containers, since the agent makes no layout choices. That is a claim to measure.

The trial, kept in `bench/catalog-trial/`:

- **Five tasks:** plan a team offsite as milestones; choose a database for a small app from three options with a recommendation; build an incident timeline from a log excerpt; compare three laptops in a table with a chart of their prices; a release checklist with a warning and a question about whether to go on.
- **Three arms:**
  - A: A2UI's basic catalog, as flat A2UI messages;
  - B: the result catalog through the nested `show` tool;
  - C: the result catalog as flat A2UI messages, to tell the catalog's effect from the nesting's.
- **Two models:** a hosted one (DeepSeek V4 Pro) and a small local one (Qwen 3.5 9B through Ollama), three tries of each task in each arm.
- **What is measured:** valid on the first try; valid after one repair; output tokens; whether the blocks show what the task needed, judged by a person from screenshots; and whether the result reads well at 360 and 1,200 pixels wide.

If B or C is at least as valid as A and better at showing what each task needs, the design goes ahead as written. If not, the catalog is rethought before anything is built.

**What the trial found** (2026-12-25, all 90 tries, [`bench/catalog-trial`](../../bench/catalog-trial/README.md)):

| Model | Arm | Valid on the first try | Valid after one repair | Median output tokens, without reasoning | Median seconds |
|---|---|---|---|---|---|
| DeepSeek V4 Pro | A | 14 of 15 | 14 of 15 | 1,787 | 45.6 |
| DeepSeek V4 Pro | B | 15 of 15 | 15 of 15 | 717 | 13.3 |
| DeepSeek V4 Pro | C | 14 of 15 | 15 of 15 | 716 | 19.3 |
| Qwen 3.5 9B | A | 0 of 15 | 2 of 15 | 788 | 20.0 |
| Qwen 3.5 9B | B | 4 of 15 | 7 of 15 | 449 | 11.9 |
| Qwen 3.5 9B | C | 0 of 15 | 3 of 15 | 542 | 13.9 |

The strong model answered validly in every arm, and with the result catalog its answers were about two and a half times smaller and three times quicker. The small model did best with the nested form, since the flat forms ask it to invent component IDs and link them, which is where most of its errors were. In the screenshots, the result catalog showed decisions, timelines and key facts directly, while arm A rebuilt them from rows of text. So the design goes ahead: agents answer through the nested `show` tool, and the kit turns the answer into A2UI's flat components for the wire.

### 8. Amendment, 2026-12-26: a way out, a note, and writing rules

Four changes to how a person answers an agent and how an agent writes. Each has its own reason.

**A way out of every decision.** People need a way out that is none of the agent's options. Every `Decision` now has a built-in "None of these" choice, drawn by the renderer after the options, in the quiet secondary style, so the recommendation keeps the emphasis. The catalog does not ask the agent to add it and the agent cannot remove it. A `Confirm` keeps Proceed and Stop, which already cover both ways to go. Choosing "None of these" raises the same `decide` action with this context:

```json
{ "name": "decide", "surfaceId": "answer", "sourceComponentId": "decision_1", "context": { "choice": null, "declined": true } }
```

A chosen option has `{ "choice": "pg" }`, as before. The two shapes are one type, `ChoiceContext`, told apart by `declined`, and every part of the project reads them through one small module (`renderer/choice-context.js`). A decline is the only case where `choice` is `null`.

**A note with any choice.** A person's own words help the agent more than a bare pick. `Decision` and `Confirm` each have an optional short text field, "Add a note (optional)", sent as `context.note`. The note is trimmed, cut to 1,000 characters, left out when empty, and is plain text everywhere: the field's value is only ever set into the page as text and never parsed as Markdown or markup. The kit gives the note to the agent as the person's own words, quoted and labelled, so it cannot pass for the kit's own sentence:

- `You asked: Which database should we use? The person chose: SQLite [sqlite] (you recommended Postgres). Their note: "It is only a demo."`
- `You asked: Which database should we use? The person chose none of your options. Their note: "I want both."`
- `You asked: Which database should we use? The person chose none of your options. They gave no reason.`

The note is quoted with JSON's rules, so a quote mark or a line break inside it stays inside the quotation. A settled block shows the decline, if there was one, and the note. `settle()` and the React `settled` prop take the same shape as the event's `context`, and a plain option id keeps working.

**Writing rules for agents.** Clear answers are read; long ones are skimmed. The catalog's instructions (and so the `show` tool's description and the server's instructions, which draw from them) now ask an agent to open by naming what was asked, give the answer in one sentence, then say what happens next and who does it, and put supporting detail after. A `Decision` offers two or three options with exactly one recommended, and each option says what follows if it is chosen. An agent never adds a "None of these" option, since the canvas adds it. Routine progress is not a canvas. The kit enforces what can be enforced: the schema (and `check`) holds a Decision's options to two or three, `check` requires the recommendation to be exactly one of them, and `check` refuses an option whose whole title is a way out, such as "None of these", "Something else" or "Neither of them", with an error that says why.

**The host owns every effect.** This is a rule of the design: a block only reports a person's choice. Nothing a block shows can make anything happen by itself, and what a choice does is decided by the host, through its own code and API. The renderer keeps to it. Only `Decision` and `Confirm` raise anything, and only a `canvas-action` event carrying the context above. No other block can raise an action, links open in a new tab without the page's context, nothing is fetched, and a note is data that goes to the host, never something the canvas acts on. A test reads the renderer's blocks and presses every control of the other blocks to keep this true.

**Catalog version.** The catalog's id moves from `v1` to `v2`. The limit of three options can refuse an answer that was valid before (a Decision with four to eight options), and the decline and the note change what a `canvas-action` carries. A host that reads `context.choice` as always text must now allow `null`.

**One question to a canvas (added 2026-12-26).** An answer holds at most one question: one `Decision` or one `Confirm`, anywhere in it, sections included. `check` refuses a second with an error that tells the model to show one question, wait for the answer, then show the next, and the instructions and the `show` tool's description say the same as a rule. The reason is that a person's answer wakes the agent once for each question, and with one question to a canvas "one answer, one wake" is exact. Without the rule, a canvas with two questions would wake the agent twice. This tightens `v2` and keeps its id: nothing outside this repository has used `v2` yet, so no answer that was valid for a real host is refused.

**Conformance cases (added 2026-12-26).** The kit's rules that a JSON Schema cannot hold, its errors, `flatten`, the text form, the choice message and the fall-back are published as data in `catalog/conformance.json`, with `catalog/CONFORMANCE.md`, so a host that ports the kit to another language can prove the port agrees. Each problem `check` finds now has a stable `path` (a JSON Pointer) and `code`, kept beside the sentence for the model, which may be reworded. Two fixes came with it: a block that is not an object (a string, say) is now refused, where it slipped past the schema before, and the fall-back's cut at 10,000 characters now counts whole characters, as the schema does.

## Alternatives considered

- **HTML written by the agent, in a sandboxed frame,** as artifacts in chat assistants work. It gives the most freedom and the least control: every answer looks different, the host's theme cannot reach it, and fitting a narrow container is left to the agent.
- **MCP Apps,** where a tool ships its own HTML page. It suits a tool whose author designs its screen; it cannot follow the host's look, and agents' own answers have no tool author.
- **A2UI's basic catalog alone.** It is the obvious first choice and the trial's arm A. Its layout pieces ask the agent to design a screen for each answer.
- **json-render.** The same idea, tied to one application's React components; agent-canvas is meant to be shared by many applications and frameworks.
- **Adaptive Cards.** A long-standing card format whose host-supplied configuration themes cards across chat platforms, a useful precedent. Its cards are form-shaped, and it predates streaming answers.
- **Markdown only.** Readable everywhere and kept as the text form; it cannot ask a question or draw a chart.

## Security considerations

- **No code from the agent.** Blocks are data. The renderer sets strings as text, builds the narrow Markdown into elements itself, and draws charts as SVG from numbers. No property of any block is ever HTML, CSS or script.
- **Words from strangers.** An agent that read an outside page may repeat its words in a block. They are drawn as text, so they cannot become markup or actions. A host may mark a canvas whose run read outside content, as AgentFellows marks such runs (RFC 0050).
- **Nothing fetched.** This version has no images and no remote resources of any kind, since an image address can carry data out of a page, a known way to leak what an agent read. Links are `https` only, show their address, and open in a new tab without the page's context.
- **Actions by name only.** A block can raise only the catalog's named actions, carrying only IDs from the block. What an action does is the host's decision.
- **Limits.** A canvas holds at most 200 blocks, a table 500 rows, a chart 1,000 points, and a string 10,000 characters; past them, the kit refuses the call with the reason, so an agent cannot flood a page.

## Open questions

- **The catalog ID.** Settled 2026-12-26: `https://agentfellows.dev/canvas/catalogs/results/v2/catalog.json`. A2UI catalog IDs are strings, by convention URIs, and this one is an address the project owns, so no one else can take it. It works as a name before anything is served there; later the site can serve the catalog file at that address for people and tools to read. Renderers never fetch it.
- **Charts.** A small SVG drawer of our own for four kinds, or a subset of Vega-Lite's grammar?
- **The renderer's base.** A2UI ships official web renderers (Lit, React, Angular). Can a custom catalog's blocks sit on `@a2ui/web_core`, or is a small renderer of our own simpler?
- **The name.** agent-canvas is chosen; check it is free on GitHub, npm and crates.io before the repository is public. The unscoped npm name `agent-canvas` belongs to an unrelated package, so the npm package is `@agentfellows/canvas`; the project, the repository, the element and the command stay agent-canvas.

## Steps

1. **The trial and the catalog's schema.** Exit: the trial's results in `bench/catalog-trial/` with a README, and the catalog as JSON Schema with its instructions.
2. **The renderer, its themes and the text form.** Exit: every block renders in the three themes at 360 and 1,200 pixels, checked by screenshots; `toText` covers every block.
3. **The agent kit and its MCP server.** Exit: an agent on Claude Code and one on a local model draw the trial's five tasks through `agent-canvas mcp`, with repair and fall-back covered by tests.
4. **AgentFellows (done, 2026-12-27).** An RFC in the AgentFellows repository, then a planner example in agent-examples whose answers arrive as a canvas.

## Implementation status

Step 1 is built: the catalog (`catalog/results.json`, `catalog/show.json` and `catalog/instructions.md`, generated by `catalog/build.mjs`) and the trial in `bench/catalog-trial`.

Step 2 is built: the renderer in `renderer/` (the `<agent-canvas>` element, one module per block or small group of blocks, its own Markdown parser, SVG charts, three themes of `--canvas-*` custom properties, `toText`), `flatten` (the one piece of the kit that step 2's tests and gallery needed, now in `kit/flatten.js`), the gallery in `gallery/`, and the checks: `node --test` tests, TypeScript `checkJs`, and `renderer/shots.mjs`, which draws every gallery entry in the three themes at 360 and 1,200 pixels in a real browser and fails on sideways scrolling, a console error or an agent string parsed as markup. Its contact sheets are in `renderer/sheets/`.

Step 3 is built: the agent kit in `kit/` (`tool.js` with the `show` tool as an MCP tool, an OpenAI-style function and an Anthropic-style tool, `instructions.js`, `check.js`, `answer.js` with the three layers in one call, `choice.js` with the agent's message for a choice, and `flatten.js`), and the MCP server `agent-canvas mcp` in `server/` and `bin/`, written by hand over stdio (protocol 2025-06-18) with a canvas window on `127.0.0.1` that carries a random token in every address and checks `Host` and `Origin`. The server offers `show` and `await_choice`. Repair and fall-back are covered by tests (`test/kit.test.js`, `test/mcp.test.js`), and the live check is in `bench/kit-live`: on Claude Code all five of the trial's tasks were drawn on the first call, and the two questions made the round trip through the canvas window; the small local model (Qwen 3.5 9B) showed a proper canvas at some point in four of the five tasks in each of two settings, though only one or two on the first call, fell back to text on three of five in each, and called `await_choice` once. Two additions came from that check and were not in the design above: the kit reads a `blocks` list sent as JSON text (and still checks it in full), and a fall-back of unreadable JSON shows its words and not its braces. What is left open: replacing the fall-back surface when the agent then sends a good answer, and how a host that owns the chat should bring a choice back (the kit's `choiceMessage` is for that). Step 4 follows.

The React layer is built, as part of the renderer's design in section 3: `react/index.js` (the `AgentCanvas` component and a `useAgentCanvas` hook), the declaration files in `types/` (made from the JSDoc by `npm run types`, committed so an install from git needs no build, and checked by `npm run check`), and `exports` in `package.json` for the renderer, `./kit`, `./react` and `./theme`. The element gained a `reset()` method for it. It is covered by a TypeScript example that `tsc` checks, a server-rendering test, and a check in a real browser with React 18 and no bundler, run by `npm run shots`. It has been tried with React 18 only.

The amendment in section 8 is built (2026-12-26): the built-in "None of these" and the note field in `renderer/blocks/choice.js`, the shared `ChoiceContext` in `renderer/choice-context.js`, `settle()` and the React `settled` prop taking it, the kit's choice message and `check` rules, the writing rules in `catalog/instructions.md` and the tool descriptions, the catalog at `v2`, and tests in the test files, in `renderer/shots.mjs` and in `test/react/browser.mjs` (a real browser).

Step 4 is built (note of 2026-12-27). The AgentFellows RFC 0074 is done: the `canvas` agent setting, the `show` tool served and checked in Rust against this catalog's conformance cases, canvases stored per run and streamed as AG-UI `canvas` and `canvas_answer` events, the answer endpoint with a `runs:answer` key, the agent woken with the choice, and a console view and Questions page. The planner example in agent-examples uses this renderer. A guide site, built from `site/` by `npm run site`, is served at https://agentfellows.dev/canvas/.
