# Catalog trial

This is the trial that [RFC 0001](../../docs/rfcs/0001-agent-results-on-a-canvas.md) asks for in section 7. It asks one question: does a catalog of result blocks (a decision, a timeline, a table) work better for an agent than A2UI's basic catalog of layout pieces (`Row`, `Column`, `Card`, `Text`)? It also asks whether the blocks are better sent nested, as the `show` tool would take them, or flat, as A2UI sends components.

The numbers are in this file. The judgment of whether each answer showed what its task needed is left for a person, in the section [Your judgment](#your-judgment).

## How it was run

- **Date:** 2026-12-25. Node 26.0.0, ajv 8.20.0 (JSON Schema 2020-12), playwright-core 1.66.1 with the installed headless Chromium shell, Ollama 0.35.0.
- **Models.** Both were called through OpenAI-compatible chat completions with one forced tool call (`tool_choice` names the tool).
  - `deepseek-v4-pro` at `https://api.deepseek.com/v1`. Thinking was left at the provider's default, which is on: the API returns its reasoning, and the reasoning counts as output tokens. The table therefore shows output tokens with and without it. The output cap was 16,384 tokens.
  - `qwen3.5:9b` through Ollama at `http://127.0.0.1:11434/v1`. Thinking was turned off with `reasoning_effort: "none"`. Ollama's `think: false` field is ignored on this endpoint, and the model still reasoned when it was used. The output cap was 8,192 tokens.
  - Temperature, top-p and the rest were left at each provider's defaults.
- **Tries.** 5 tasks x 3 arms x 2 models x 3 tries = 90 trials. A trial that fails its check is sent back once (see below), so some trials made two calls.
- **Tasks.** The five tasks of the RFC are in [`tasks/`](tasks/): a team offsite plan, a database choice, an incident timeline from a 12-line log, a laptop comparison with a price chart, and a release checklist with a risky step. Each is a realistic message with concrete details. Names and numbers are invented.

### The three arms

| Arm | Tool | Catalog | Shape |
|---|---|---|---|
| A | `render` | A2UI 1.0's basic catalog | flat: `{"components": [...], "dataModel"?: {...}}`, a component with id `root` is required |
| B | `show` | the result catalog | nested: `{"blocks": [...]}`, a `Section` holds blocks in `children` |
| C | `render` | the result catalog | flat: `{"components": [...]}`, `root` required, a `Section` lists child ids |

### What each model was given

Every arm got the same system frame, "You answer by calling the tool. Choose components that show the answer clearly.", then its catalog's instructions, then its schema.

- **Instructions.** A: the basic catalog's own `instructions` field plus the component section of A2UI's implementation guide (the rendering notes cut, since they are written for renderer authors), plus two lines on ids and `root`. B and C: [`catalog/instructions.md`](../../catalog/instructions.md), plus a short note on how to send blocks (nested for B, flat for C; C's note is part of the catalog's own `instructions`).
- **Schema.** The tool's own parameter list is the same short outline in all three arms (an array of components that each have a string `id` and `component`, or of blocks that each have a string `component`). The arm's whole schema is written into the system prompt as one bundled JSON Schema, so that no model has to follow a cross-file `$ref`. I did not test whether either provider accepts the full schema as the tool's parameters; the short outline was used from the start so that all three arms are treated alike. The schemas:
  - A: the basic catalog's 18 components and the common types they use, with A2UI's descriptions. Its 14 functions (`formatString` and the others) were left out of the prompt to save space, and the instructions do not use them. A's schema is about 20,000 characters.
  - B: [`catalog/show.json`](../../catalog/show.json), about 11,000 characters.
  - C: [`catalog/results.json`](../../catalog/results.json)'s components and the common types they use, about 12,000 characters. In the prompt (not in validation), A2UI's `ComponentCommon` was cut down to just `id` for both A and C.
  - A median first call took about 8,200 input tokens, B about 5,000 and C about 5,400 (DeepSeek's count).

### Checking, repair and fall-back

Each answer is checked with ajv against the arm's full schema. For the flat arms the check also asks for unique ids, a `root`, every child id present, and no cycles. For our catalog it also checks what JSON Schema cannot: `Decision.recommended` must be one of the option ids, and a chart may hold at most 1,000 points in all. Our blocks refuse properties they do not know (a typo would otherwise draw nothing), which A2UI's basic catalog does not do. A's checks follow A2UI's own schema, including its rule that component ids are plain identifiers, so `my-card` is refused and `my_card` is fine.

To give readable errors, each component is checked against its own block's schema (picked by its `component` name). The whole bundled schema is checked too; the two never disagreed on a final answer (the check is in `report.mjs`). The nested form's limits of 200 blocks in all and 1,000 chart points in all are checked by code, since JSON Schema cannot count across nesting.

When a call fails, the errors (up to 20) go back as the tool's result, and the model is asked to call the tool again. A second failure counts as **fell back to text**: in the product, the person would then see the agent's words as plain text. A reply with no tool call, or arguments that are not JSON, counts as a failure too.

### Drawing the answers

[`render-trial.mjs`](render-trial.mjs) is **throwaway**. It is not the product renderer, which is RFC 0001 step 2. It draws each final valid answer as plain HTML with one neutral stylesheet that all arms share, a wrapper with `container-type: inline-size`, and every agent string set as text. A's components are mapped simply (inputs and buttons are drawn but do nothing; a `Tabs` shows only its first tab; a `Modal` shows only its trigger; images, icons and video are placeholders). Our blocks are drawn as tables, simple SVG charts, a timeline, milestones and a decision with its recommended option marked. Tables sit in a box that scrolls sideways; they do not turn into stacked rows in a narrow pane, as the real renderer will.

Each answer was screenshot at 360 and 1,200 px wide, and horizontal overflow was measured (any element whose `scrollWidth` is more than 1 px beyond its `clientWidth`, or a page wider than the screen).

## Results


### deepseek (deepseek-v4-pro)

| Arm | Trials | Valid first try | Valid after repair | Fell back to text | Median output tokens (first call) | Median answer tokens (first call, without reasoning) | Median seconds (first call) | Overflow at 360 | Overflow at 1,200 |
|---|---|---|---|---|---|---|---|---|---|
| A | 15 | 14 | 14 | 1 | 7287 | 1787 | 45.6 | 0 of 14 | 0 of 14 |
| B | 15 | 15 | 15 | 0 | 1892 | 717 | 13.3 | 4 of 15 | 0 of 15 |
| C | 15 | 14 | 15 | 0 | 2730 | 716 | 19.3 | 5 of 15 | 0 of 15 |

### local (qwen3.5:9b)

| Arm | Trials | Valid first try | Valid after repair | Fell back to text | Median output tokens (first call) | Median answer tokens (first call, without reasoning) | Median seconds (first call) | Overflow at 360 | Overflow at 1,200 |
|---|---|---|---|---|---|---|---|---|---|
| A | 15 | 0 | 2 | 13 | 788 | 788 | 20 | 0 of 2 | 0 of 2 |
| B | 15 | 4 | 7 | 8 | 449 | 449 | 11.9 | 2 of 7 | 0 of 7 |
| C | 15 | 0 | 3 | 12 | 542 | 542 | 13.9 | 0 of 3 | 0 of 3 |

### What the first-try failures were

| Model | Arm | Failed first try | Only unknown-property errors | Other (examples) |
|---|---|---|---|---|
| deepseek | A | 1 | 0 | the arguments are not valid JSON (Unterminated string in JSON at posit |
| deepseek | B | 0 | 0 |  |
| deepseek | C | 1 | 0 | /children/N must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$"; /id must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$" |
| local | A | 15 | 0 | /id must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$"; /child must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$"; /children/N must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$" |
| local | B | 11 | 0 | /blocks must be array; the tool is called 'show', not 'Table'; the tool is called 'show', not 'Milestones' |
| local | C | 15 | 0 | /components must be array; /id must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$"; no component has the id 'root' |

DeepSeek tokens, round main: 315069 in, 217409 out (of which 163483 reasoning). All rounds including smoke tests: 323222 in, 222617 out.
Final answers that the arm's full bundled schema refused although the trial's checks passed: 0.

How to read the tables: "Trials" are the 15 trials of each arm (5 tasks x 3 tries). "Valid after repair" counts the first-try successes too. "Median output tokens" is for the first call only. Overflow is counted over the answers that were valid and so could be drawn, which is why the denominators for the small local model are small.

Per task and arm (answers valid after repair, out of 3):

| | offsite | database | incident | laptops | release |
|---|---|---|---|---|---|
| deepseek A | 2 | 3 | 3 | 3 | 3 |
| deepseek B | 3 | 3 | 3 | 3 | 3 |
| deepseek C | 3 | 3 | 3 | 3 | 3 |
| local A | 0 | 1 | 0 | 1 | 0 |
| local B | 1 | 1 | 3 | 2 | 0 |
| local C | 2 | 1 | 0 | 0 | 0 |

### A short, neutral reading of the numbers

- **DeepSeek V4 Pro** wrote valid answers almost every time in all three arms: 14, 15 and 14 of 15 on the first try. The two first-try failures were a cut-off (A, offsite, try 3: its reasoning used 14,966 of the 16,384 tokens and the answer stopped mid-string; the repaired answer also failed) and component ids with hyphens in C. So validity does not separate the arms for a strong model.
- **Output size does separate them.** Without reasoning, the median first answer was about 720 tokens in B and C, and about 1,790 in A, roughly 2.5 times more. With reasoning, B was 1,892, C 2,730 and A 7,287. The median first call took 13 s in B, 19 s in C and 46 s in A. A model that arranges Rows and Columns spends tokens (and thinking) on layout.
- **Qwen3.5 9B** found it hard in every arm. It failed its first call in 11 of 15 trials in B and in all 15 in A and C, and after the repair it was valid in 7 of 15 (B), 3 of 15 (C) and 2 of 15 (A). The most common errors in A and C were component ids with hyphens (A2UI's identifier rule), missing `id` or `root`, and passing the `components` array as a JSON string instead of an array. In B it often passed `blocks` as a string, or named a block (`Section`, `Table`) as the tool. B has no ids, and that avoided the largest class of the flat arms' errors.
- **Overflow.** No answer in any arm made the page wider than the screen. The only overflow found was the sideways scroll of a table box at 360 px in B and C (11 answers, all of them tables, most with six or seven columns). A has no table block: the agents built tables from Rows of Text, which squeezed into narrow columns instead of overflowing.
- **Repairs.** For DeepSeek a repair was needed twice and worked once. For Qwen a repair rescued 8 of 41 first-try failures.
- **Caveats.** Three tries per cell is a small sample. The two models are two points, not a survey. The prompts differ in length because the catalogs differ in size, which is part of the claim being tested but also a difference in input cost. The strict "unknown property is an error" rule is our design and is not applied to A.

## Your judgment

The RFC's third measure, "whether the blocks show what the task needed", is a judgment for a person, from the screenshots. The contact sheets put the three arms side by side for each task and model, using the first try of each arm that gave a valid answer (try 1 if none did; a fell-back arm shows its errors in place of a picture). Each model and task has a sheet at 1,200 px and one at 360 px, in [`results/sheets/`](results/sheets/):

- deepseek / offsite: [1,200 px](results/sheets/deepseek-offsite-1200.png), [360 px](results/sheets/deepseek-offsite-360.png)
- deepseek / database: [1,200 px](results/sheets/deepseek-database-1200.png), [360 px](results/sheets/deepseek-database-360.png)
- deepseek / incident: [1,200 px](results/sheets/deepseek-incident-1200.png), [360 px](results/sheets/deepseek-incident-360.png)
- deepseek / laptops: [1,200 px](results/sheets/deepseek-laptops-1200.png), [360 px](results/sheets/deepseek-laptops-360.png)
- deepseek / release: [1,200 px](results/sheets/deepseek-release-1200.png), [360 px](results/sheets/deepseek-release-360.png)
- local / offsite: [1,200 px](results/sheets/local-offsite-1200.png), [360 px](results/sheets/local-offsite-360.png)
- local / database: [1,200 px](results/sheets/local-database-1200.png), [360 px](results/sheets/local-database-360.png)
- local / incident: [1,200 px](results/sheets/local-incident-1200.png), [360 px](results/sheets/local-incident-360.png)
- local / laptops: [1,200 px](results/sheets/local-laptops-1200.png), [360 px](results/sheets/local-laptops-360.png)
- local / release: [1,200 px](results/sheets/local-release-1200.png), [360 px](results/sheets/local-release-360.png)

Your verdicts (to fill in): for each task and arm, did the answer show what the task needed (right blocks, the recommendation visible, the risk stood out), and did it read well at 360 px?

| Task | A | B | C | Notes |
|---|---|---|---|---|
| offsite | | | | |
| database | | | | |
| incident | | | | |
| laptops | | | | |
| release | | | | |

### My own observations (Claude, not a judgment)

I looked at DeepSeek's sheets for the laptops, release and offsite tasks only, and did not review the rest.

- In B and C the laptop answer used a `Table`, a bar `Chart` and a `Callout`; in A the table was a grid of Rows of Text and the chart was drawn with plain bars, with fewer cues for the eye.
- For the release task B and C used a `Callout` in danger tone for the irreversible migration, `Steps` with statuses and owners, and a `Confirm` with Stop marked as the recommendation. A made a checklist from Rows with icons and two buttons, and marked its recommendation with a sentence and a primary-styled "Hold release" button. That reads well, but the agent had to design it, and a host cannot tell that the choice is a decision.
- For the offsite task all three arms laid out nine or ten stages. B and C used `Milestones` with due dates and deliverables, A used Cards with the same facts written as text.
- At 360 px the B and C answers stayed in one column and read well apart from wide tables; A's answers also fit.

## Rounds and what was set aside

| Round | What | Where |
|---|---|---|
| `smoke` | One call (DeepSeek, A, database, try 1) to check the scripts. Not counted. | `results/trials.jsonl` |
| `main` | The 90 trials of the tables above. | `results/trials.jsonl` |

Two trials of the main round (local, C, offsite, tries 1 and 2) first stopped because Ollama answered HTTP 500 four times in a row ("XML syntax error": the model wrote a tool call the server could not read). Those attempts were not recorded as trials. The runner was then changed to count such an error as a failed call that can be repaired, and the two trials were run again, with new samples. The first attempts are only in `results/logs/main-local.log`. Five trials (local, C: database 1, release 1, release 2, laptops 3, offsite 3) needed a retry for a transient server error before a call went through; `retries` in each attempt says so. The render step was run again after I made icons in a Row stop stretching in the throwaway renderer; the sheets and screenshots come from the later render.

Every answer is kept in `results/trials.jsonl`, one line per trial: model, arm, task, try, `valid_first`, `valid_after_repair`, `fell_back`, the errors, each call's input tokens, output tokens, reasoning tokens and seconds, the raw arguments of each call, and the final payload. `results/render.jsonl` has the overflow measurements, one line per answer and width.

## Files

- `tasks/`: the five task messages.
- `lib/arms.mjs`: the arms, prompts and validators. `lib/chat.mjs`: the model calls. `lib/key.mjs`: reads the DeepSeek key from a local env file at run time (it is never printed or written).
- `run-trial.mjs`: `node run-trial.mjs deepseek` and `node run-trial.mjs local`.
- `render-trial.mjs` (throwaway renderer) and `render-all.mjs` (screenshots, overflow, sheets). `report.mjs`: the tables.
- `test.mjs`: checks that the catalog files agree and that every example in the instructions is valid.
- `a2ui/`: A2UI's own files for reference (Apache 2.0, see `a2ui/NOTICE`).
- `results/`: `trials.jsonl`, `render.jsonl`, `summary.md`, `logs/`, `sheets/`. The 112 single screenshots (`results/shots/`, 14 MB) are not committed to keep the repository small; `node render-all.mjs` makes them again from `trials.jsonl`.

To run it again: `npm install`, then `node test.mjs`, `node run-trial.mjs deepseek`, `node run-trial.mjs local`, `node render-all.mjs`, `node report.mjs`. DeepSeek needs a key, in `DEEPSEEK_API_KEY` or in an env file named by `TRIAL_ENV_FILE` (see `lib/key.mjs`).
