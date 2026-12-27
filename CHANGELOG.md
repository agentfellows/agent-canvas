# Changelog

Every change worth knowing about, newest first. The format follows [Keep a Changelog](https://keepachangelog.com), and versions follow [Semantic Versioning](https://semver.org): before 1.0, a minor version may change the API.

## Unreleased

## 0.1.0 - 2026-12-27

The first release: agents can describe an answer in a small catalog of blocks, and your application draws it in its own look. It is published on npm as `@agentfellows/canvas`.

### Added

- **A catalog of 14 blocks on A2UI 1.0,** such as a decision, a callout, a table, a chart, a plan and a timeline, with JSON Schema for each. Every answer also has a plain-text form, so nothing is ever blank.
- **The renderer,** the `<agent-canvas>` web component. It is plain ES modules with no build step, draws inside whatever space it is given, and comes with three themes (dark, light and follow-page) that you restyle through `--canvas-*` custom properties.
- **A React component,** `AgentCanvas` and a `useAgentCanvas` hook in `@agentfellows/canvas/react`, with TypeScript types.
- **The agent kit** in `@agentfellows/canvas/kit`: the `show` tool as an MCP tool, an OpenAI-style function and an Anthropic-style tool, the instructions that teach a model when to use each block, `check` to test an answer against the catalog, repair that tells the agent exactly what to fix once, a fall-back to plain text after a second failure, and `choiceMessage` to hand the person's choice back to the agent.
- **Choices,** with a recommended option, a built-in "None of these" and a short note, settled on the page once answered.
- **Conformance cases** in `catalog/conformance.json`, so a port of the kit to another language can show it behaves the same.
- **An MCP server and canvas window for trying it,** started with `npx @agentfellows/canvas mcp`. Any MCP client can draw on a canvas and wait for the person's choice.
