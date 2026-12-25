// One OpenAI-compatible chat call with a forced tool call, timed.

import { deepseekKey } from "./key.mjs";

/**
 * The two models. `extra` is added to every request body; nothing else is
 * set except the output cap. Temperature is left to each provider's default.
 */
export const MODELS = {
  deepseek: {
    id: "deepseek-v4-pro",
    base: "https://api.deepseek.com/v1",
    maxTokens: 16384, // reasoning counts toward it
    extra: {},
    thinking: "provider default (on: the API returns reasoning_content)",
    timeoutMs: 600_000,
    authHeader: () => ({ authorization: `Bearer ${deepseekKey()}` }),
  },
  local: {
    id: "qwen3.5:9b",
    base: "http://127.0.0.1:11434/v1",
    maxTokens: 8192,
    // Ollama's OpenAI endpoint turns thinking off with reasoning_effort "none".
    // The `think: false` field is ignored there (the model still reasons).
    extra: { reasoning_effort: "none" },
    thinking: "off (reasoning_effort: none)",
    timeoutMs: 600_000,
    authHeader: () => ({}),
  },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {keyof typeof MODELS} modelName
 * @param {object[]} messages
 * @param {{ tool: string, toolDescription: string, parameters: object }} arm
 * @returns {Promise<{ message: any, usage: any, seconds: number, finish: string, retries: number }>}
 */
export async function chat(modelName, messages, arm) {
  const model = MODELS[modelName];
  const body = {
    model: model.id,
    messages,
    tools: [{ type: "function", function: { name: arm.tool, description: arm.toolDescription, parameters: arm.parameters } }],
    tool_choice: { type: "function", function: { name: arm.tool } },
    max_tokens: model.maxTokens,
    stream: false,
    ...model.extra,
  };
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    const started = Date.now();
    try {
      const response = await fetch(`${model.base}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", ...model.authHeader() },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(model.timeoutMs),
      });
      if (response.status === 401 || response.status === 403) {
        throw Object.assign(new Error(`the API refused the key (HTTP ${response.status})`), { fatal: true });
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`);
      const json = await response.json();
      const choice = json.choices?.[0];
      return {
        message: choice?.message ?? {},
        usage: json.usage ?? {},
        seconds: (Date.now() - started) / 1000,
        finish: choice?.finish_reason ?? "",
        retries: attempt,
      };
    } catch (error) {
      if (error.fatal) throw error;
      lastError = error;
      await sleep(2000 * 2 ** attempt);
    }
  }
  throw lastError;
}
