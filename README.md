# agent-canvas

agent-canvas lets an application show an agent's answers as a clear interface: a decision with its recommended option and a question to go on, a plan broken into milestones, a timeline, a table, a chart, a warning worth reading. The agent describes what it means in a small catalog of blocks, and the canvas draws it in the application's own theme, inside whatever space it is given, from a wide page to a narrow chat pane. The canvas draws ordinary HTML that your styles reach (it does not paint pixels on an HTML `<canvas>`).

The agent never writes HTML, styles or scripts, only data in the catalog's blocks. That keeps a stranger's words that reach an agent from reaching your page as code, and lets one answer wear any skin.

It speaks [A2UI](https://a2ui.org), the open protocol for agent-driven interfaces, and works with any agent: on its own, through an MCP server, or inside [AgentFellows](https://github.com/agentfellows/agentfellows).

Nothing is built yet: the design is [RFC 0001](docs/rfcs/0001-agent-results-on-a-canvas.md).

## What it will do first

- **A catalog of result blocks:** callouts, tags and highlights; tables, charts and key facts; steps, timelines, milestones and progress; decisions and confirmations, with the agent's recommendation.
- **A renderer** as web components, with themes as CSS custom properties and layouts that follow their container.
- **An agent kit:** a `show` tool with the catalog's schema, instructions that teach an agent when to use each block, and a check that sends a broken answer back once and otherwise shows it as text.
- **Decisions that come back:** the person's choice returns to the agent as its next message.

## Where it can grow

A canvas is a surface an agent and a person share, so later RFCs can add more to it: interactive dashboards, live previews of what an agent builds, documents and reports, diagrams, inline annotations, comparisons between versions, and a person and an agent working on the same thing together.

## Documents

- [RFCs](docs/rfcs/README.md): designs, numbered from 0001.

## Licence

Apache 2.0. See [LICENSE](LICENSE).
