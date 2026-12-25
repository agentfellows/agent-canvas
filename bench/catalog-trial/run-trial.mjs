// Runs the trial: tasks x arms x tries for one model, appending one JSON line
// per trial to results/trials.jsonl. Safe to stop and start again; it skips
// trials already recorded for the same round.
//
//   node run-trial.mjs <deepseek|local> [--round main] [--tries 3] [--concurrency 3]
//   node run-trial.mjs local --only A:offsite:1     (one trial, for a smoke test)

import { appendFileSync, mkdirSync, readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ARMS } from "./lib/arms.mjs";
import { MODELS, chat } from "./lib/chat.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const modelName = args[0];
const flag = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
if (!MODELS[modelName]) {
  console.error("usage: node run-trial.mjs <deepseek|local> [--round main] [--tries 3] [--concurrency 3] [--only ARM:task:try]");
  process.exit(2);
}
const round = flag("round", "main");
const tries = Number(flag("tries", "3"));
const concurrency = Number(flag("concurrency", modelName === "deepseek" ? "3" : "1"));
const only = flag("only", null);

const resultsDir = join(here, "results");
mkdirSync(resultsDir, { recursive: true });
const trialsFile = join(resultsDir, "trials.jsonl");

const tasks = Object.fromEntries(
  readdirSync(join(here, "tasks"))
    .filter((f) => f.endsWith(".md"))
    .map((f) => [f.replace(/\.md$/, ""), readFileSync(join(here, "tasks", f), "utf8").trim()]),
);

const done = new Set(
  existsSync(trialsFile)
    ? readFileSync(trialsFile, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((t) => t.round === round).map((t) => `${t.model}|${t.arm}|${t.task}|${t.try}`)
    : [],
);

/**
 * A chat call that turns an API error into an empty reply. Ollama answers
 * HTTP 500 when the model wrote a tool call it cannot parse; that is a failed
 * answer, not a reason to stop the trial. A refused key still stops everything.
 */
async function safeChat(...callArgs) {
  try {
    return await chat(...callArgs);
  } catch (error) {
    if (/refused the key/.test(error.message)) throw error;
    return { message: { content: "" }, usage: {}, seconds: 0, finish: "error", retries: 3, apiError: error.message };
  }
}

/** Pulls the tool call's arguments out of a reply, or says why there are none. */
function parseCall(message, tool) {
  const call = message.tool_calls?.[0];
  if (!call) return { input: null, raw: message.content ?? "", errors: ["no tool call: the reply was plain text; call the tool"] };
  const raw = call.function?.arguments ?? "";
  if (call.function?.name !== tool) return { input: null, raw, errors: [`the tool is called '${tool}', not '${call.function?.name}'`], call };
  try {
    return { input: JSON.parse(raw), raw, errors: [], call };
  } catch (e) {
    return { input: null, raw, errors: [`the arguments are not valid JSON (${e.message})`], call };
  }
}

function attemptRecord(reply, parsed, errors) {
  return {
    input_tokens: reply.usage.prompt_tokens ?? null,
    output_tokens: reply.usage.completion_tokens ?? null,
    reasoning_tokens: reply.usage.completion_tokens_details?.reasoning_tokens ?? null,
    seconds: reply.seconds,
    finish: reply.finish,
    retries: reply.retries,
    api_error: reply.apiError ?? null,
    raw: parsed.raw,
    errors,
  };
}

async function runTrial(arm, task, n) {
  const messages = [
    { role: "system", content: arm.system },
    { role: "user", content: tasks[task] },
  ];
  const checkReply = (reply) => {
    const parsed = parseCall(reply.message, arm.tool);
    if (reply.apiError) parsed.errors = [`the server could not read the tool call (${reply.apiError.slice(0, 160)}); call the tool again`];
    const errors = parsed.input ? arm.validate(parsed.input) : parsed.errors;
    return { parsed, errors };
  };

  const reply1 = await safeChat(modelName, messages, arm);
  const first = checkReply(reply1);
  const trial = {
    round, model: modelName, model_id: MODELS[modelName].id, arm: arm.id, task, try: n,
    date: new Date().toISOString(),
    valid_first: first.errors.length === 0,
    valid_after_repair: first.errors.length === 0,
    fell_back: false,
    errors: first.errors,
    attempts: [attemptRecord(reply1, first.parsed, first.errors)],
    final_payload: first.errors.length === 0 ? first.parsed.input : null,
  };

  if (first.errors.length > 0) {
    // Repair once: the errors go back as the tool's own result.
    const assistant = { role: "assistant", content: reply1.message.content ?? "" };
    if (reply1.message.reasoning_content) assistant.reasoning_content = reply1.message.reasoning_content;
    const text =
      "The check refused this call. Fix every problem below and call the tool again with the complete corrected answer.\n" +
      first.errors.slice(0, 20).map((e) => `- ${e}`).join("\n");
    if (reply1.message.tool_calls?.[0]) {
      assistant.tool_calls = reply1.message.tool_calls;
      messages.push(assistant, { role: "tool", tool_call_id: reply1.message.tool_calls[0].id, content: text });
    } else {
      messages.push(assistant, { role: "user", content: text });
    }
    const reply2 = await safeChat(modelName, messages, arm);
    const second = checkReply(reply2);
    trial.attempts.push(attemptRecord(reply2, second.parsed, second.errors));
    trial.valid_after_repair = second.errors.length === 0;
    trial.fell_back = second.errors.length > 0;
    trial.final_payload = second.errors.length === 0 ? second.parsed.input : null;
  }
  if (trial.final_payload) trial.full_schema_ok = arm.fullSchemaOk(trial.final_payload);
  return trial;
}

const queue = [];
for (let n = 1; n <= tries; n++) {
  for (const task of Object.keys(tasks)) {
    for (const arm of Object.values(ARMS)) queue.push([arm, task, n]);
  }
}
const wanted = only ? queue.filter(([a, t, n]) => `${a.id}:${t}:${n}` === only) : queue;
const todo = wanted.filter(([a, t, n]) => !done.has(`${modelName}|${a.id}|${t}|${n}`));
console.log(`${modelName}: ${todo.length} trials to run (${wanted.length - todo.length} already recorded), concurrency ${concurrency}`);

let finished = 0;
async function worker() {
  while (todo.length > 0) {
    const [arm, task, n] = todo.shift();
    try {
      const trial = await runTrial(arm, task, n);
      appendFileSync(trialsFile, JSON.stringify(trial) + "\n");
      finished += 1;
      const a = trial.attempts;
      console.log(
        `[${finished}] ${modelName} ${arm.id} ${task} #${n}: first ${trial.valid_first ? "valid" : "invalid"}, final ${trial.fell_back ? "FELL BACK" : "valid"}, ${a.map((x) => `${x.output_tokens} tok ${x.seconds.toFixed(0)}s`).join(" + ")}`,
      );
    } catch (error) {
      console.error(`trial ${modelName} ${arm.id} ${task} #${n} stopped: ${error.message}`);
      if (/refused the key/.test(error.message)) process.exit(1);
    }
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
console.log("done");
