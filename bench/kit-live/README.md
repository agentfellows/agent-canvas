# Live check of the agent kit and its MCP server

This is the exit check of step 3 of [RFC 0001](../../docs/rfcs/0001-agent-results-on-a-canvas.md): does an agent on Claude Code, and one on a small local model, draw the catalog trial's five tasks through `agent-canvas mcp`, with repair and fall-back working? The tests cover repair and fall-back in code. This folder shows what happens with real models.

Each task is one try, so read the numbers as a first look and not as a rate. The catalog trial ran each task three times in each arm for that reason.

A note on names: the page the server opens for the person is now called the canvas window. The records in `results/` were made before the rename and call it the viewer; they are left as they were.

## How it was run

Both runs use the five tasks of [`../catalog-trial/tasks/`](../catalog-trial/tasks) (a team offsite as milestones, a database choice, an incident timeline, three laptops compared, a release checklist with a question). Each is given to the model as the user's message, with one line of system prompt, the same frame the trial used: "Answer by calling the canvas tools. Choose blocks that show the answer clearly." The kit's instructions reach the model through the MCP server's own `instructions`.

The person is played by a small script. When a `show` result says the answer asks a question, the script waits 1.5 seconds and posts a choice to the canvas window's `/choice` address with the token, as the page does when someone presses "Choose this". On the database task it takes the agent's recommendation. On the release task it goes against it: the agent recommends stopping, and the script chooses to go ahead, so the agent should be told "you recommended Stop". A run counts as a choice round trip only if the agent's `await_choice` call returned the kit's "You asked: ... The person chose: ..." message.

After each tool result the script takes a picture of the real canvas window page at 1,200 pixels wide with headless Chromium. The last picture of a run is its final canvas.

**Claude Code** ([`run-claude.mjs`](run-claude.mjs)): one `claude -p` per task, in a fresh empty directory, with `--mcp-config` naming only `agent-canvas mcp`, `--strict-mcp-config`, `--tools ""` (no built-in tools at all), `--allowedTools` limited to the two canvas tools, `--model sonnet`, `--setting-sources project`, no slash commands and no saved session. The model that answered, as Claude Code reported it, was `claude-sonnet-5-6`. The script reads Claude Code's `stream-json` events for the tool calls, results, cost and time.

**Local model** ([`run-local.mjs`](run-local.mjs)): a small MCP client loop. It starts `agent-canvas mcp`, lists its tools, offers them to `qwen3.5:9b` through Ollama's OpenAI-compatible API at `127.0.0.1:11434/v1` with thinking off (`reasoning_effort: "none"`, as the trial found), runs the tool calls the model makes against the server, and stops when the model answers without a tool call or after ten turns. Tool choice is `auto`, as in a real agent, so a model may answer in plain text and draw nothing. It ran in two settings:

- **short schema:** what the trial did for every model. The server is started with `--outline`, so `show` has the short schema, and the full schema is written into the system prompt as text.
- **full schema:** the server's default, where `show` carries the catalog's full schema as its parameters.

Whatever the model sends in `blocks` as text that is not an array goes to the server as it is, so the server's own check answers it.

## Results

Final records, one run per task and setting ([`results/table.md`](results/table.md)). "Valid first try" means the first `show` call was accepted. "Repaired" means the first was refused with errors and a later one was accepted. "Fell back" means the canvas gave up after a second refusal and showed the agent's words as text. A run can do both: the local model often had one canvas fall back and then showed a good one.

| Task | Model | Valid first try | Repaired | Fell back | Choice round trip | Cost | Seconds |
|---|---|---|---|---|---|---|---|
| offsite | Claude Code, sonnet | yes | no | no | not asked | $0.073 | 23 |
| database | Claude Code, sonnet | yes | no | no | yes | $0.057 | 16 |
| incident | Claude Code, sonnet | yes | no | no | not asked | $0.047 | 12 |
| laptops | Claude Code, sonnet | yes | no | no | not asked | $0.040 | 8 |
| release | Claude Code, sonnet | yes | no | no | yes | $0.060 | 17 |
| offsite | qwen3.5:9b, short schema | no | yes | no | not asked | none (local) | 27 |
| database | qwen3.5:9b, short schema | no | no | yes | no | none (local) | 105 |
| incident | qwen3.5:9b, short schema | yes | no | no | not asked | none (local) | 13 |
| laptops | qwen3.5:9b, short schema | no | no | yes | not asked | none (local) | 181 |
| release | qwen3.5:9b, short schema | no | no | yes | no | none (local) | 60 |
| offsite | qwen3.5:9b, full schema | no | no | yes | not asked | none (local) | 64 |
| database | qwen3.5:9b, full schema | yes | no | no | no | none (local) | 49 |
| incident | qwen3.5:9b, full schema | yes | no | no | not asked | none (local) | 17 |
| laptops | qwen3.5:9b, full schema | no | no | yes | not asked | none (local) | 54 |
| release | qwen3.5:9b, full schema | no | no | yes | no | none (local) | 52 |

The five Claude Code runs cost $0.277 in all. The contact sheets, with every final canvas at 1,200 pixels, are [`results/sheet-claude.jpg`](results/sheet-claude.jpg), [`results/sheet-local.jpg`](results/sheet-local.jpg) and [`results/sheet-local-full.jpg`](results/sheet-local-full.jpg); the full pictures are in [`results/shots/`](results/shots).

## A short reading

- **Claude Code drew every task on its first call,** with no repair and no fall-back. It called `show` once for the offsite, incident and laptops tasks. On the database and release tasks it showed a decision, called `await_choice`, received the choice through the canvas window, and then showed a second canvas that followed from it: the setup steps for the chosen database, and an ordered plan for going ahead against its own advice. It also gave the canvas window's address in its closing words, as the first `show` result suggests.
- **The choice made the round trip with Claude Code, against the recommendation too.** On the release task the script went against the agent's advice, and the agent received "The person chose: Go ahead [proceed] (you recommended Stop)." The local model never got through the two questions it was asked: on the release task it never drew a decision in either setting, and on the database task it drew one, the script answered, and the model ended its turn with a plain-text reply and never called `await_choice`. Its one round trip came on the laptops task, where it added a decision of its own after four refused or fallen-back attempts, called `await_choice`, and was told "The person chose: Vertex Studio 16 [vertex_studio_16] (you recommended Northwind Air 14)."
- **The small model is where repair and fall-back earn their place, and where they are not enough.** In both settings it often sent `blocks` as a string that holds JSON and not as an array, and the string was often not valid JSON (brackets closed in the wrong order, which Ollama's parser then hands over as text). Other mistakes were a stray property such as `caption` on a `Timeline`, or `recommended` on an option. The errors named each one correctly and the model usually did not fix them in its second call. The fall-back then showed readable text and not a broken canvas, which is what it is for, but it is not what the person wanted.
- **The full schema in the tool did a little better than the short one for this model:** two first-try canvases (database and incident) against one (incident), and the same number of fall-backs overall (three and three). One run per task cannot tell that apart from luck. The catalog trial saw the same model give 4 of 15 valid first tries on the nested form.
- **Costs.** Claude Code's runs cost between 4 and 7 cents and took 8 to 23 seconds. The local model costs nothing and took between 13 and 181 seconds, longer when it kept calling `show` after a fall-back.

## What changed because of this check

The local model's first rounds (kept in `results/round-1/`, `results/round-2/` and `results/round-3/`, set aside) led to three small changes to the kit, each with a test:

1. The error for a list sent as text now says to send the array itself (round 1 to round 2).
2. The kit reads a `blocks` string that is a valid JSON array, checks it in full, and tells the agent it did so (round 2 to round 3). The kit still refuses every other slip.
3. When the text is not valid JSON, the fall-back takes its readable strings, and not the braces and keys it first showed (round 3 to the final records).

The final records and the contact sheets were made after the third change. The earlier rounds ran on earlier versions of the code, so they are not comparable with the final ones, and they are kept as they were.

## Left over

- After a fall-back the model often calls `show` again, so the person sees the fall-back text and then the proper canvas. The kit could replace the first surface. It does not yet.
- Whether `await_choice` should be needed at all for a model that does not call it is open: a host that owns the chat can bring the person's choice back as the next message, as RFC 0001 section 5 describes, and the kit's `choiceMessage` is for that.
- One run per task and setting says little about rates. A fuller comparison would repeat each task several times.

## Files

- `run-claude.mjs`, `run-local.mjs`: the two runners. `report.mjs` builds the table and the contact sheets from the records.
- `lib/`: the MCP client, the canvas window helpers (open it in a browser, post a choice), the scripted person, the tally, the contact sheet, and the scrubber that takes local paths and personal names out of every committed record.
- `results/claude-<task>.json`, `results/local-<task>.json`, `results/local-full-<task>.json`: one record per run, with the full transcript of tool calls and results.
- `results/round-N/`: earlier runs of the local model, set aside.
- `results/shots/`, `results/sheet-*.jpg`, `results/table.md`: the pictures and the table.

To repeat it: `npm install`, then `node bench/kit-live/run-claude.mjs` (needs Claude Code signed in, and `CLAUDE_JOB_DIR` set to a directory whose `tmp` folder may hold scratch runs) and `node bench/kit-live/run-local.mjs` (needs Ollama with `qwen3.5:9b`), then `node bench/kit-live/report.mjs`. The headless browser path is the one `renderer/shots.mjs` uses.
