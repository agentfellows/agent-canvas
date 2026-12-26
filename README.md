# agent-canvas

agent-canvas lets an application show an agent's answers as a clear interface: a decision with its recommended option and a question to go on, a plan broken into milestones, a timeline, a table, a chart, a warning worth reading. The agent describes what it means in a small catalog of blocks, and the canvas draws it in the application's own theme, inside whatever space it is given, from a wide page to a narrow chat pane. The canvas draws ordinary HTML that your styles reach (it does not paint pixels on an HTML `<canvas>`).

The agent never writes HTML, styles or scripts, only data in the catalog's blocks. That keeps a stranger's words that reach an agent from reaching your page as code, and lets one answer wear any skin.

It speaks [A2UI](https://a2ui.org), the open protocol for agent-driven interfaces, and works with any agent: on its own, through an MCP server, or inside [AgentFellows](https://github.com/agentfellows/agentfellows).

The design is [RFC 0001](docs/rfcs/0001-agent-results-on-a-canvas.md). It is mostly built: the catalog, the renderer, the text form, the agent kit and the MCP server exist, and the AgentFellows integration does not yet.

## What exists now

- **A catalog of fourteen result blocks:** callouts, tags and highlights; tables, charts and key facts; steps, timelines, milestones and progress; decisions and confirmations, with the agent's recommendation. It is JSON Schema in [`catalog/`](catalog), with instructions that teach an agent when to use each block.
- **A renderer** in [`renderer/`](renderer): the `<agent-canvas>` web component, with plain ES modules, no build step and no run-time dependencies. It takes A2UI messages, draws the blocks as they arrive, and follows the width of its container (a timeline runs across a wide canvas and down a narrow one, a table becomes labelled cards in a chat pane). Its default look is agentfellows.dev's: near-black and white with soft greys, serif headings, and five muted accents, in `dark` (the default) and `light`. A third theme, `follow-page`, takes the page's own font and colours. Every colour, font and space is a `--canvas-*` CSS custom property, all listed in [`renderer/theme.js`](renderer/theme.js), so a host can give the canvas its own colours. Charts are drawn as SVG by the renderer itself.
- **Decisions that come back:** a `Decision` or `Confirm` marks and preselects the recommended option, sends nothing until the person chooses, then raises a `canvas-action` event and shows the choice as settled. Every `Decision` also gets a quiet "None of these" button, drawn by the canvas (the agent does not add it and cannot remove it), because people need a way out that is none of the agent's options. A `Decision` or `Confirm` also takes a short note, "Add a note (optional)", which goes to the agent as the person's own words.
- **The text form:** `toText(messages)` gives any answer as Markdown, for logs, email and hosts without the renderer.
- **An agent kit** in [`kit/`](kit): the `show` tool in MCP, OpenAI and Anthropic shapes; the catalog's instructions for a system prompt; a check that tells a model what to fix; `answer`, which checks a call, asks for one repair and otherwise shows the agent's words as text, so a canvas is never broken or empty; `choiceMessage`, which turns a person's choice into the agent's next message; and `flatten`, which turns the nested answer into A2UI messages.
- **An MCP server,** `agent-canvas mcp`, so any agent that speaks MCP can draw on a canvas, with a small canvas window on your own computer where you see the canvases and answer their questions (see below).
- **A live check** of both, with Claude Code and a small local model, in [`bench/kit-live`](bench/kit-live/README.md): Claude Code drew all five of the trial's tasks on its first call and received the person's choices; the small model often fell back to text, which is what the fall-back is for.
- **A [gallery](gallery/index.html)** of every block and of real agent answers from the catalog trial, and a script that draws all of it in a real browser at 360 and 1,200 pixels in each theme, with [contact sheets](renderer/sheets).

### Using the renderer

```html
<agent-canvas></agent-canvas> <!-- dark by default; theme="light" or "follow-page" -->
<script type="module">
  import "./renderer/canvas.js"; // defines <agent-canvas>
  import { flatten } from "./kit/flatten.js";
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
  // With a note:      context: { choice: "pg", note: "Only if we can export later." }
  // None of these:    context: { choice: null, declined: true }   (and a note, if they wrote one)

  canvas.settle("decision_1", "pg"); // show a choice made earlier (or the whole context, to keep a decline and a note)
  console.log(toText(messages));     // the same answer as Markdown
</script>
```

Browsers load ES modules only over http. To see the gallery, run `npm install` and `npm run gallery`, then open `http://localhost:4173/gallery/`. `npm run check` type-checks the code (TypeScript reads the JSDoc types) and a TypeScript React example, checks the declaration files in `types/` are current, runs the tests and checks the catalog files are current; `npm run shots` is the browser check and rebuilds the contact sheets.

### In a React app

`agent-canvas/react` is a thin layer over the same web component, with TypeScript types. It needs React 18 or later, which you already have; React is an optional peer dependency, so nobody else installs it. The package is not published yet, so for now it comes from a clone.

```tsx
import { AgentCanvas } from "agent-canvas/react";
import type { CanvasActionDetail } from "agent-canvas";

export function Answer({ messages }: { messages: unknown[] }) {
  return (
    <div style={{ maxWidth: 640 }}> {/* the canvas takes its width from here */}
      <AgentCanvas
        messages={messages}      // A2UI messages; or answer={{ blocks: [...] }} in the nested form
        theme="follow-page"      // "dark" (default), "light" or "follow-page"
        onChoice={(detail: CanvasActionDetail) => console.log(detail.context.choice)}
        settled={{ decision_1: "pg" }} // answers given earlier, by block id: an option id or a whole context
      />
    </div>
  );
}
```

When `messages` only grows, the new ones are sent to the canvas; when it is replaced or gets shorter, the canvas is cleared and drawn again. `className`, `style` and a `ref` to the element work as on any component. For a host that streams, `useAgentCanvas()` gives a `ref` and `receive`, `reset` and `settle` functions. Importing it is safe on a server, such as Next.js: the server renders the bare `<agent-canvas>` tag and the browser draws into it. `<agent-canvas>` itself also type-checks in JSX. Types for every block, the messages and the `canvas-action` detail are in [`types/`](types), made from the JSDoc comments by `npm run types` and checked by `npm run check`. A browser check of the component (React 18, with no bundler) runs in `npm run shots`.

### Using the kit

The kit is for an application that calls a model itself. It needs Node 22 or later and `npm install` (its one run-time dependency is `ajv`, which checks the answer against the catalog's schema).

```js
import { answer, anthropicShowTool, choiceMessage, instructions } from "./kit/index.js";

// 1. Give the model the tool and the instructions. `openaiShowTool()` and
//    `mcpShowTool()` give the other shapes (the comments in kit/tool.js say which
//    schema each one carries and why).
const tools = [anthropicShowTool()];
const system = instructions({ awaitChoice: false }); // your host brings the person's answer back itself

// 2. When the model calls `show`, run what it sent through `answer`.
let attempt = 1; // 1 for a first try, 2 for the call that follows a repair
const result = answer(toolInput, { attempt, surfaceId: "answer" });
if (result.kind === "repair") {
  // Send result.message back as the tool's result (an error), and let the model try once more.
  attempt = 2;
} else {
  // "ok" or "fallback": draw result.messages with the renderer, and keep result.text in the agent's history.
}

// 3. When the person chooses, the canvas raises `canvas-action`. Give the agent what it says.
const next = choiceMessage(event.detail, result.messages);
// "You asked: Which database should we use? The person chose: SQLite [sqlite] (you recommended Postgres)."
// With a note:  ... (you recommended Postgres). Their note: "It is only a demo."
// None of these: "You asked: ... The person chose none of your options. Their note: "I want both.""
//                (or "... They gave no reason.")
```

`check(input)` alone gives the list of problems, written for a model: where each is, what is wrong and what is allowed. Besides the catalog's schema it holds a `Decision` to two or three options with exactly one recommended, and refuses an option that is only a way out, such as "None of these", since the canvas adds that itself. An answer may hold only one question (one `Decision` or `Confirm`, sections included): a second is refused with a note to show one, wait for the answer, then show the next. Each problem `check` finds also comes as `problems`, with a stable `path` and `code` for programs, beside the sentence for the model.

The instructions also carry the writing rules: open by naming what was asked, give the answer in one sentence, then say what happens next and who does it, and put supporting detail after. Routine progress is plain text, not a canvas.

### Porting the kit

The kit's rules are also published as data, so another implementation, in Rust or any language, can be tested against them: [`catalog/conformance.json`](catalog/conformance.json) holds the cases, and [`catalog/CONFORMANCE.md`](catalog/CONFORMANCE.md) says how to use them. The file is written by a script from the kit itself, and `npm run check` fails if it is out of date.

### Using the MCP server

`agent-canvas mcp` is an MCP server over stdio, so any MCP client can use it. It offers two tools: `show`, which draws blocks on the person's canvas, and `await_choice`, which waits for the person to answer a decision or a confirmation and gives the agent their answer. Its instructions teach the agent when to use each block.

The package is not published yet, so run it from a clone. Install once with `npm install`, then give your client the full path to `bin/agent-canvas.js`.

Claude Code:

```sh
claude mcp add canvas -- node /path/to/agent-canvas/bin/agent-canvas.js mcp
```

Any other MCP client takes the same command in its settings:

```json
{
  "mcpServers": {
    "canvas": {
      "command": "node",
      "args": ["/path/to/agent-canvas/bin/agent-canvas.js", "mcp"]
    }
  }
}
```

**What you see.** When the server starts it prints a line like `agent-canvas canvas window: http://127.0.0.1:53124/q3F...x/` on stderr, and the agent is given the same address in the result of its first `show`, so it can tell you. Open it in a browser. Each time the agent shows something, a canvas appears on the page, live, in the dark theme (a switch in the corner gives light and follow-page). A decision shows the agent's recommendation selected, and nothing is sent until you press "Choose this" (or "None of these", if no option is right; either can carry a short note); your choice goes to the agent as its next message, and the block stays on the page showing what you chose. Options: `--port <number>` to pick the canvas window's port instead of a free one, and `--outline` to offer `show` with a short schema, for a client whose model struggles with the full one.

**If a call is wrong.** The first time `show` gets something the catalog refuses, it tells the agent exactly what to fix, and nothing is drawn. If the next call fails too, the agent's own words are shown as plain text instead, and the agent is told so. You never see a broken or empty canvas.

**If you never answer.** `await_choice` waits for 120 seconds by default (`timeoutSeconds`, at most 600). If you have not answered by then it returns "No choice yet" as an ordinary answer, the question stays on your canvas, and the agent can wait again or carry on. If you answer later, the answer is kept, and the agent gets it the next time it calls `await_choice`.

**Safety.** The canvas window listens on `127.0.0.1` only. Its address holds a random token made when the server starts, and every request (the page, the renderer's files, the live feed and your choices) must carry it, so another website open in your browser cannot read what the agent shows or answer for you. The server also checks the `Host` and `Origin` of each request, sends no permission for other sites, and serves only the canvas window page and the renderer's own files, nothing else on your disk. An agent's words reach the page only as text, as the renderer always does.

### The host owns every effect

A block only reports a person's choice. Nothing a block shows can make anything happen by itself: what a choice does is decided by your application, through its own code and API. Only `Decision` and `Confirm` raise anything, and only a `canvas-action` event with the person's choice and note, which you may act on or ignore. No other block raises an action, and links open in a new tab. A note is the person's own words, plain text everywhere; treat it as you would any text a person typed.

### Still to come

- **AgentFellows integration** (RFC 0001, step 4).

## Where it can grow

A canvas is a surface an agent and a person share, so later RFCs can add more to it: interactive dashboards, live previews of what an agent builds, documents and reports, diagrams, inline annotations, comparisons between versions, and a person and an agent working on the same thing together.

## Documents

- [RFCs](docs/rfcs/README.md): designs, numbered from 0001.

## Licence

Apache 2.0. See [LICENSE](LICENSE).
