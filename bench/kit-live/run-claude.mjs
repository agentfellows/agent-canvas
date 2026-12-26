// Live check on Claude Code: one `claude -p` run per task of the catalog
// trial, with only `agent-canvas mcp` as its tool server.
//
//   node bench/kit-live/run-claude.mjs [task ...]      (default: all five)
//
// Each run happens in a fresh empty directory under $CLAUDE_JOB_DIR/tmp, so
// no repository is in reach. Claude Code speaks MCP to the server itself.
// This script watches Claude Code's event stream, plays the person through
// the canvas window's endpoint when a question is shown, and takes the picture.
//
// Writes results/claude-<task>.json and results/shots/claude-<task>.png.

import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { makeAnswerer } from "./lib/answerer.mjs";
import { scrub } from "./lib/scrub.mjs";
import { tally } from "./lib/tally.mjs";
import { openCanvasWindow } from "./lib/canvas-window.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const tasksDir = join(root, "bench", "catalog-trial", "tasks");
const results = join(here, "results");
mkdirSync(join(results, "shots"), { recursive: true });

if (!process.env.CLAUDE_JOB_DIR) throw new Error("CLAUDE_JOB_DIR is not set: runs must happen under its tmp directory");
const scratch = join(process.env.CLAUDE_JOB_DIR, "tmp");
mkdirSync(scratch, { recursive: true });

const MODEL = "sonnet";
// The same one-line frame the trial gave every model.
const FRAME = "Answer by calling the canvas tools. Choose blocks that show the answer clearly.";
const QUESTION_TASKS = new Set(["database", "release"]);

const wanted = process.argv.slice(2);
const tasks = readdirSync(tasksDir).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, "")).filter((t) => wanted.length === 0 || wanted.includes(t));

for (const task of tasks) await runTask(task);

/** @param {string} task */
async function runTask(task) {
  const prompt = readFileSync(join(tasksDir, `${task}.md`), "utf8").trim();
  const dir = mkdtempSync(join(scratch, `kit-live-${task}-`));
  const config = join(dir, "mcp.json");
  writeFileSync(config, JSON.stringify({ mcpServers: { canvas: { command: process.execPath, args: [join(root, "bin", "agent-canvas.js"), "mcp"] } } }));
  const cwd = join(dir, "work");
  mkdirSync(cwd);

  const args = [
    "-p", prompt,
    "--mcp-config", config, "--strict-mcp-config",
    "--allowedTools", "mcp__canvas__show", "mcp__canvas__await_choice",
    "--tools", "", // no built-in tools at all: the canvas is the only way to act
    "--model", MODEL,
    "--append-system-prompt", FRAME,
    "--setting-sources", "project",
    "--disable-slash-commands", "--no-session-persistence",
    "--max-budget-usd", "1",
    "--output-format", "stream-json", "--verbose",
  ];

  console.log(`\n== claude ${MODEL}: ${task}`);
  const started = Date.now();
  const child = spawn("claude", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (c) => (stderr += c));

  /** @type {Map<string, { name: string, input: any }>} */
  const pending = new Map();
  /** @type {import("./lib/tally.mjs").Call[]} */
  const calls = [];
  /** @type {any[]} */
  const transcript = [];
  /** @type {any} */
  let init = null;
  /** @type {any} */
  let final = null;
  /** @type {string | undefined} */
  let windowUrl;
  /** @type {Awaited<ReturnType<typeof openCanvasWindow>> | undefined} */
  let canvasWindow;
  const answerer = makeAnswerer({ task, windowUrl: () => windowUrl, log: (l) => console.log(l) });

  for await (const line of createInterface({ input: child.stdout })) {
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === "system" && event.subtype === "init") {
      // Keep only what says how the run was set up, not the paths and ids around it.
      init = { model: event.model, tools: event.tools, mcp_servers: event.mcp_servers?.map((s) => ({ name: s.name, status: s.status })) };
    } else if (event.type === "assistant") {
      for (const part of event.message?.content ?? []) {
        if (part.type === "tool_use") {
          pending.set(part.id, { name: part.name.replace(/^mcp__canvas__/, ""), input: part.input });
          transcript.push({ role: "assistant", tool_use: { name: part.name, input: part.input } });
          console.log(`  tool call: ${part.name}`);
        } else if (part.type === "text" && part.text.trim()) {
          transcript.push({ role: "assistant", text: part.text });
        }
      }
    } else if (event.type === "user") {
      for (const part of event.message?.content ?? []) {
        if (part.type !== "tool_result") continue;
        const call = pending.get(part.tool_use_id);
        if (!call) continue;
        const text = Array.isArray(part.content) ? part.content.map((c) => c.text ?? "").join("") : String(part.content ?? "");
        const done = { ...call, text, isError: part.is_error === true };
        calls.push(done);
        transcript.push({ role: "tool", name: call.name, isError: done.isError, text });
        console.log(`  result of ${call.name}: ${text.split("\n")[0].slice(0, 110)}${done.isError ? " (error)" : ""}`);
        if (call.name === "show") {
          const found = text.match(/(http:\/\/127\.0\.0\.1:\d+\/[\w-]+\/)/)?.[1];
          if (found && !windowUrl) {
            windowUrl = found;
            // Opened now, and kept open, so a picture is possible after the server stops.
            canvasWindow = await openCanvasWindow(found);
          }
          answerer.onShow(call.input, text);
        }
        // A picture after each result; the last one is the final canvas. Taken
        // in line, one at a time, while the server is still up.
        if (canvasWindow) {
          const asked = call.name === "show" && /asks the person a question/.test(text);
          if (asked) await new Promise((r) => setTimeout(r, 2200)); // let the person's choice land first
          await canvasWindow.shoot(join(results, "shots", `claude-${task}.png`));
        }
      }
    } else if (event.type === "result") {
      final = event;
    }
  }
  await new Promise((resolve) => (child.exitCode !== null ? resolve(null) : child.on("exit", resolve)));
  await canvasWindow?.close();

  const record = {
    runner: "claude-code",
    model: MODEL,
    model_reported: init?.model,
    task,
    seconds: (Date.now() - started) / 1000,
    duration_ms: final?.duration_ms,
    cost_usd: final?.total_cost_usd ?? null,
    turns: final?.num_turns,
    usage: final?.usage,
    is_error: final?.is_error ?? true,
    ...tally(calls, QUESTION_TASKS.has(task)),
    choices_posted: answerer.answered,
    final_text: final?.result ?? null,
    stderr: stderr.trim().slice(0, 2000),
    setup: init,
    transcript,
  };
  writeFileSync(join(results, `claude-${task}.json`), scrub(JSON.stringify(record, null, 2)) + "\n");
  console.log(`   ${record.valid_first_try ? "valid first try" : record.repaired ? "repaired" : record.fell_back ? "FELL BACK" : "no canvas"}; choice ${record.choice_round_trip}; $${record.cost_usd}; ${record.seconds.toFixed(0)} s`);
}
