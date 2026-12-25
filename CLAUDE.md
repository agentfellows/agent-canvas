# agent-canvas

A canvas for agents' answers: an agent describes what it means in a small catalog of blocks, such as a decision, a plan or a timeline, and the canvas draws it in the host application's own look, inside whatever space it is given. It speaks A2UI on the wire. Open source, Apache 2.0. Written for strangers.

## Objective

Let any application show an agent's results as a clear, themed interface, without designing a screen for each kind of answer, and without ever running HTML or code an agent wrote.

- **The agent describes; the host draws.** An agent sends data in the catalog's blocks. Style belongs to the host's theme, and layout to the space the canvas is given.
- **A small catalog, named for meaning.** A block says what something is (a decision, a warning, a milestone), never how it looks. Add a block only when a real answer needs it and no block can say it.
- **Never blank.** Every answer also has a plain-text form, and an answer that cannot be drawn is shown as text.
- **Standards first.** A2UI for the messages and catalogs, AG-UI and MCP for carrying them, JSON Schema for the blocks. Invent only what they leave out.
- **Claim only what exists.** The README says what can be used today.

## Rules

- **Designs first.** RFCs in `docs/rfcs/`, numbered from 0001. Build a step only after its RFC is accepted.
- **Plain JavaScript with types,** checked by TypeScript (`checkJs`) from JSDoc comments, as ES modules a browser loads without a build step. Web components for the renderer, so it works in any framework or none. Comments say why, and explain a construct a newcomer may not know the first time a file uses it.
- **Few dependencies,** none at run time in the renderer if it can be helped. Measure before adding one.
- **Themes are CSS custom properties,** and layouts follow the container (`@container` queries), never the window.
- **Measurements** behind an RFC go in `bench/`, a folder each: the scripts, every trial's raw result, rounds set aside included, and a README indexing the rounds.

## Never mention private projects

This repository will be public. It must never name, describe or link to private applications or other private projects of the owner: not in code, comments, examples, tests, docs or commit messages. Examples use generic systems (a research desk, a support desk).

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org), checked by `.githooks/commit-msg`. Enable it once per clone: `git config core.hooksPath .githooks`.

- **Form:** `type(scope): description`. Types: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`, `style`. The scope is the part (`catalog`, `renderer`, `kit`, ...), or none for the whole repository.
- **Description:** imperative, lowercase unless it starts with a name, no full stop, at most 72 characters. Name the governing RFC when there is one: `(RFC 0001)`.
- **Body,** after a blank line, wrapped at 72: why, and what the diff does not show.
- **No attribution lines.** The hook refuses them.
