# agent-canvas

Show an agent's answer as something a person can read at a glance, and let them answer back.

![An agent's answer drawn by agent-canvas: a release checklist, three warnings and a question with the agent's recommendation marked](docs/images/canvas.png)

## Why it exists

Agents are good at working things out, but their answers often arrive as a long paragraph, even when what a person needs is a plan, a table, a warning or a clear choice. agent-canvas gives the agent a small set of blocks to answer with, draws them in your app's own look, and carries the person's choice back to the agent so the work can go on. The agent only ever sends data, so your page stays yours: no agent can put code on it.

It works with any agent and any backend, and it speaks [A2UI](https://a2ui.org), the open protocol for agent-driven interfaces.

## What you get

- **Fourteen blocks** an agent can answer with: callouts, tags, highlights, key facts, tables, charts, steps, timelines, milestones, progress, sections, text, decisions and confirmations.
- **A web component and a React component** that draw those blocks in your page, in dark, light or your page's own colours, and fit any width, from a full page to a narrow chat pane.
- **Choices that come back:** a decision shows the agent's recommendation, the person picks an option (or "None of these", with a note), and your app receives their choice.
- **An agent kit** for your server: the `show` tool for your model, a check that tells the model what to fix, a plain-text fall-back so nobody sees a broken answer, and the message that tells the agent what the person chose.
- **An MCP server** to try it all with Claude Code or any MCP client, without writing code.

## Install

```sh
npm install @agentfellows/canvas
```

It needs Node 22 or later for the kit. The page side has no dependencies.

## Quick start

### Draw an answer in your page

```js
import "@agentfellows/canvas"; // defines <agent-canvas>

const canvas = document.querySelector("agent-canvas");
for (const message of messages) canvas.receive(message); // the messages your server sent

canvas.addEventListener("canvas-action", (event) => {
  sendToYourServer(event.detail); // the person's choice
});
```

### In a React app

```tsx
import { AgentCanvas } from "@agentfellows/canvas/react";

<AgentCanvas messages={messages} onChoice={(detail) => sendToYourServer(detail)} />;
```

### Connect your own agent

```js
import { anthropicShowTool, instructions, answer, choiceMessage } from "@agentfellows/canvas/kit";

// 1. Give your model the tool and its instructions.
const tools = [anthropicShowTool()]; // or openaiShowTool(), mcpShowTool()
const system = instructions({ awaitChoice: false }); // your app brings the person's choice back

// 2. When the model calls `show`, check what it sent.
const result = answer(toolInput, { attempt: 1 });
// result.kind is "ok" or "fallback": send result.messages to your page.
// result.kind is "repair": send result.message back to the model, then try again with attempt: 2.

// 3. When the person chooses, tell the agent.
const next = choiceMessage(choice, result.messages);
// "You asked: Which database should we use? The person chose: Postgres [pg] (your recommendation)."
```

The guide's [Get started](https://agentfellows.dev/canvas/guide/get-started) page walks through each step.

## Try it without writing code

Add the MCP server to Claude Code:

```sh
claude mcp add canvas -- npx -y @agentfellows/canvas mcp
```

Ask for something like a plan or a decision. The agent prints the address of a small canvas window on your own computer; open it to see its answers and to answer its questions. Other MCP clients take the same command, `npx -y @agentfellows/canvas mcp`.

## With AgentFellows

[AgentFellows](https://agentfellows.dev) does the server side for you: switch on `canvas` for an agent, and it checks and stores each canvas, streams it to your app, and wakes the agent when the person chooses, even days later. See [Show answers on a canvas](https://agentfellows.dev/docs/canvas) and the [planner example](https://github.com/agentfellows/agent-examples/tree/main/planner).

## Learn more

The guide at **<https://agentfellows.dev/canvas/guide/>** has every block drawn live:

- [The blocks](https://agentfellows.dev/canvas/guide/blocks): what each one is for, with its text form.
- [Choices](https://agentfellows.dev/canvas/guide/choices): recommendations, "None of these", notes, and what the agent hears back.
- [The agent kit](https://agentfellows.dev/canvas/guide/kit): the tool, the check and its error codes, and the fall-back.
- [Themes](https://agentfellows.dev/canvas/guide/themes): the three themes and every colour you can change.
- [MCP server](https://agentfellows.dev/canvas/guide/mcp): options, and how the canvas window keeps your answers private.

Porting the kit to another language? [`catalog/CONFORMANCE.md`](catalog/CONFORMANCE.md) has the test cases. The design and its decisions are in [RFC 0001](docs/rfcs/0001-agent-results-on-a-canvas.md).

## Develop

```sh
npm install
npm run check    # types, tests and the catalog files
npm run gallery  # every block, at http://localhost:4173/gallery/
npm run shots    # draws everything in a real browser and checks it
```

## Licence

Apache 2.0. See [LICENSE](LICENSE).
