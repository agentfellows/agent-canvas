// Live check on a local model: a small MCP client loop. It starts
// `agent-canvas mcp`, offers the server's tools to a model through Ollama's
// OpenAI-compatible API, runs the tool calls the model makes against the
// server, and plays the person through the canvas window's endpoint.
//
//   node bench/kit-live/run-local.mjs [--schema outline|full] [--tag NAME] [task ...]
//
// The default is what the catalog trial did for every model: the server is
// started with --outline, so `show` has the short schema, and the full schema
// goes into the system prompt as text (the kit's `instructions({ schema: true })`).
// `--schema full` gives the model the catalog's full schema as the tool's
// parameters instead. Tool choice is "auto", as in a real agent: the model may
// answer in plain text, and then nothing is drawn.
//
// Writes results/<tag>-<task>.json and results/shots/<tag>-<task>.png,
// where the tag is "local" (or "local-full" for --schema full).

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { instructions } from "../../kit/index.js";
import { makeAnswerer } from "./lib/answerer.mjs";
import { McpClient } from "./lib/mcp-client.mjs";
import { scrub } from "./lib/scrub.mjs";
import { tally } from "./lib/tally.mjs";
import { openCanvasWindow } from "./lib/canvas-window.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tasksDir = join(here, "..", "catalog-trial", "tasks");
const results = join(here, "results");
mkdirSync(join(results, "shots"), { recursive: true });

const argv = process.argv.slice(2);
const flag = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const schemaMode = flag("schema", "outline");
const tag = flag("tag", schemaMode === "full" ? "local-full" : "local");
const wanted = argv.filter((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));

const MODEL = { id: "qwen3.5:9b", base: "http://127.0.0.1:11434/v1", maxTokens: 8192, extra: { reasoning_effort: "none" } };
const FRAME = "Answer by calling the canvas tools. Choose blocks that show the answer clearly.";
const QUESTION_TASKS = new Set(["database", "release"]);
const MAX_TURNS = 10;

const tasks = readdirSync(tasksDir).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, "")).filter((t) => wanted.length === 0 || wanted.includes(t));
for (const task of tasks) await runTask(task);

/** One chat call. An API error is a turn with no reply, not the end of the run. */
async function chat(messages, tools) {
  const started = Date.now();
  try {
    const response = await fetch(`${MODEL.base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL.id, messages, tools, tool_choice: "auto", max_tokens: MODEL.maxTokens, stream: false, ...MODEL.extra }),
      signal: AbortSignal.timeout(600_000),
    });
    if (!response.ok) return { error: `HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`, seconds: (Date.now() - started) / 1000 };
    const json = await response.json();
    return { message: json.choices?.[0]?.message ?? {}, usage: json.usage ?? {}, seconds: (Date.now() - started) / 1000 };
  } catch (error) {
    return { error: String(error.message ?? error), seconds: (Date.now() - started) / 1000 };
  }
}

/** @param {string} task */
async function runTask(task) {
  const prompt = readFileSync(join(tasksDir, `${task}.md`), "utf8").trim();
  console.log(`\n== ${tag} ${MODEL.id}: ${task}`);
  const started = Date.now();

  const client = new McpClient(schemaMode === "full" ? [] : ["--outline"]);
  const init = await client.initialize();
  const windowUrl = await client.windowUrl;
  const canvasWindow = await openCanvasWindow(windowUrl);
  const mcpTools = await client.listTools();
  // MCP's tool list, in the shape an OpenAI-style API wants.
  const tools = mcpTools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } }));

  // The server's own instructions carry the catalog; the full schema is added
  // as text when the tool itself carries only the outline.
  const system = `${FRAME}\n\n${schemaMode === "full" ? init.instructions : instructions({ schema: true })}`;
  const messages = [{ role: "system", content: system }, { role: "user", content: prompt }];

  /** @type {import("./lib/tally.mjs").Call[]} */
  const calls = [];
  const transcript = [];
  const turns = [];
  const answerer = makeAnswerer({ task, windowUrl: () => windowUrl, log: (l) => console.log(l) });
  let finalText = null;

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    const reply = await chat(messages, tools);
    turns.push({ turn, seconds: reply.seconds, input_tokens: reply.usage?.prompt_tokens ?? null, output_tokens: reply.usage?.completion_tokens ?? null, api_error: reply.error ?? null });
    if (reply.error) {
      // Ollama answers 500 when the model wrote a tool call it cannot parse.
      console.log(`  turn ${turn}: ${reply.error.slice(0, 100)}`);
      transcript.push({ role: "api_error", text: reply.error });
      messages.push({ role: "user", content: "The tool call could not be read. Call the tool again." });
      continue;
    }
    const message = reply.message;
    messages.push({ role: "assistant", content: message.content ?? "", ...(message.tool_calls ? { tool_calls: message.tool_calls } : {}) });
    if (message.content?.trim()) transcript.push({ role: "assistant", text: message.content });
    if (!message.tool_calls?.length) {
      finalText = message.content ?? "";
      break;
    }
    for (const call of message.tool_calls) {
      const name = call.function?.name;
      let input;
      try {
        input = JSON.parse(call.function?.arguments ?? "{}");
      } catch {
        // Unreadable arguments go to the server as text where the blocks belong; its check says so.
        input = { blocks: call.function?.arguments ?? "" };
      }
      transcript.push({ role: "assistant", tool_use: { name, input } });
      const result = mcpTools.some((t) => t.name === name) ? await client.callTool(name, input) : { content: [{ text: `There is no tool called ${name}.` }], isError: true };
      const text = result.content.map((c) => c.text).join("");
      calls.push({ name, input, text, isError: result.isError === true });
      transcript.push({ role: "tool", name, isError: result.isError === true, text });
      messages.push({ role: "tool", tool_call_id: call.id, content: text });
      console.log(`  turn ${turn}: ${name} -> ${text.split("\n")[0].slice(0, 100)}${result.isError ? " (error)" : ""}`);
      if (name === "show") answerer.onShow(input, text);
      const asked = name === "show" && /asks the person a question/.test(text);
      if (asked) await new Promise((r) => setTimeout(r, 2200));
      await canvasWindow.shoot(join(results, "shots", `${tag}-${task}.png`));
    }
  }

  await canvasWindow.close();
  await client.close();

  const sum = (key) => turns.reduce((n, t) => n + (t[key] ?? 0), 0);
  const record = {
    runner: "ollama-mcp-loop",
    model: MODEL.id,
    schema: schemaMode,
    task,
    seconds: (Date.now() - started) / 1000,
    model_seconds: turns.reduce((n, t) => n + t.seconds, 0),
    cost_usd: 0,
    turns: turns.length,
    input_tokens: sum("input_tokens"),
    output_tokens: sum("output_tokens"),
    reached_turn_limit: finalText === null,
    ...tally(calls, QUESTION_TASKS.has(task)),
    choices_posted: answerer.answered,
    final_text: finalText,
    turn_log: turns,
    transcript,
  };
  writeFileSync(join(results, `${tag}-${task}.json`), scrub(JSON.stringify(record, null, 2)) + "\n");
  console.log(`   ${record.valid_first_try ? "valid first try" : record.repaired ? "repaired" : record.fell_back ? "FELL BACK" : "no canvas"}; choice ${record.choice_round_trip}; ${record.seconds.toFixed(0)} s`);
}
