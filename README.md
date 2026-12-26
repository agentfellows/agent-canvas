# agent-canvas

agent-canvas lets an application show an agent's answers as a clear interface: a decision with its recommended option and a question to go on, a plan broken into milestones, a timeline, a table, a chart, a warning worth reading. The agent describes what it means in a small catalog of blocks, and the canvas draws it in the application's own theme, inside whatever space it is given, from a wide page to a narrow chat pane. The canvas draws ordinary HTML that your styles reach (it does not paint pixels on an HTML `<canvas>`).

The agent never writes HTML, styles or scripts, only data in the catalog's blocks. That keeps a stranger's words that reach an agent from reaching your page as code, and lets one answer wear any skin.

It speaks [A2UI](https://a2ui.org), the open protocol for agent-driven interfaces, and works with any agent: on its own, through an MCP server, or inside [AgentFellows](https://github.com/agentfellows/agentfellows).

The design is [RFC 0001](docs/rfcs/0001-agent-results-on-a-canvas.md). It is partly built: the catalog, the renderer and the text form exist, and the agent kit, the MCP server and the AgentFellows integration do not yet.

## What exists now

- **A catalog of fourteen result blocks:** callouts, tags and highlights; tables, charts and key facts; steps, timelines, milestones and progress; decisions and confirmations, with the agent's recommendation. It is JSON Schema in [`catalog/`](catalog), with instructions that teach an agent when to use each block.
- **A renderer** in [`renderer/`](renderer): the `<agent-canvas>` web component, with plain ES modules, no build step and no run-time dependencies. It takes A2UI messages, draws the blocks as they arrive, and follows the width of its container (a timeline runs across a wide canvas and down a narrow one, a table becomes labelled cards in a chat pane). Its default look is agentfellows.dev's: near-black and white with soft greys, serif headings, and five muted accents, in `dark` (the default) and `light`. A third theme, `follow-page`, takes the page's own font and colours. Every colour, font and space is a `--canvas-*` CSS custom property, all listed in [`renderer/theme.js`](renderer/theme.js), so a host can give the canvas its own colours. Charts are drawn as SVG by the renderer itself.
- **Decisions that come back:** a `Decision` or `Confirm` marks and preselects the recommended option, sends nothing until the person chooses, then raises a `canvas-action` event and shows the choice as settled.
- **The text form:** `toText(messages)` gives any answer as Markdown, for logs, email and hosts without the renderer.
- **A first piece of the kit:** `flatten` turns the nested answer an agent writes (`catalog/show.json`) into A2UI messages.
- **A [gallery](gallery/index.html)** of every block and of real agent answers from the catalog trial, and a script that draws all of it in a real browser at 360 and 1,200 pixels in each theme, with [contact sheets](renderer/sheets).

### Using the renderer

```html
<agent-canvas></agent-canvas> <!-- dark by default; theme="light" or "follow-page" -->
<script type="module">
  import "./renderer/canvas.js"; // defines <agent-canvas>
  import { flatten } from "./renderer/kit/flatten.js";
  import { toText } from "./renderer/text.js";

  const canvas = document.querySelector("agent-canvas");

  // An answer in the nested form an agent writes, made into A2UI messages.
  const messages = flatten({
    blocks: [
      { component: "Callout", tone: "warning", title: "Heads up", text: "The migration cannot be undone." },
      {
        component: "Decision",
        question: "Which database should we use?",
        options: [{ id: "pg", title: "Postgres" }, { id: "sqlite", title: "SQLite" }],
        recommended: "pg",
        why: "You already run it.",
      },
    ],
  });
  for (const message of messages) canvas.receive(message); // each message, as it arrives

  canvas.addEventListener("canvas-action", (e) => console.log(e.detail));
  // { name: "decide", surfaceId: "answer", sourceComponentId: "decision_1", context: { choice: "pg" } }

  canvas.settle("decision_1", "pg"); // show a choice made earlier
  console.log(toText(messages));     // the same answer as Markdown
</script>
```

Browsers load ES modules only over http. To see the gallery, run `npm install` and `npm run gallery`, then open `http://localhost:4173/gallery/`. `npm run check` type-checks the code (TypeScript reads the JSDoc types), runs the tests and checks the catalog files are current; `npm run shots` is the browser check and rebuilds the contact sheets.

### Still to come

- **An agent kit:** a `show` tool with the catalog's schema, a check that sends a broken answer back once and otherwise shows it as text, and an MCP server (RFC 0001, step 3).
- **Decisions that reach the agent:** the kit turning a choice into the agent's next message.
- **AgentFellows integration** (step 4).

## Where it can grow

A canvas is a surface an agent and a person share, so later RFCs can add more to it: interactive dashboards, live previews of what an agent builds, documents and reports, diagrams, inline annotations, comparisons between versions, and a person and an agent working on the same thing together.

## Documents

- [RFCs](docs/rfcs/README.md): designs, numbered from 0001.

## Licence

Apache 2.0. See [LICENSE](LICENSE).
