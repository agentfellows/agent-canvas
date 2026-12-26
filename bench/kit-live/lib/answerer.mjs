// Plays the person. When a `show` result says the answer asks a question, it
// waits a moment (so the agent is usually already in await_choice, the
// harder case) and posts a choice through the canvas window's endpoint.

import { flatten } from "../../../kit/index.js";
import { pickChoice, postChoice } from "./canvas-window.mjs";

/**
 * @param {{ task: string, windowUrl: () => string | undefined, log: (line: string) => void }} options
 */
export function makeAnswerer({ task, windowUrl, log }) {
  /** What was answered, for the record. @type {{ surfaceId: string, componentId: string, choice: string, status: number }[]} */
  const answered = [];

  return {
    answered,
    /**
     * @param {any} input What the agent sent to `show`.
     * @param {string} resultText What `show` answered.
     */
    onShow(input, resultText) {
      const surfaceId = resultText.match(/as (canvas-\d+)\./)?.[1];
      if (!surfaceId || !/asks the person a question/.test(resultText)) return;
      const url = windowUrl() ?? resultText.match(/(http:\/\/127\.0\.0\.1:\d+\/[\w-]+\/)/)?.[1];
      if (!url) return;
      const components = flatten(input, { surfaceId })[1].updateComponents?.components ?? [];
      for (const block of components.filter((c) => c.component === "Decision" || c.component === "Confirm")) {
        const choice = pickChoice(task, block);
        setTimeout(async () => {
          const status = await postChoice(url, { name: block.component === "Decision" ? "decide" : "confirm", surfaceId, componentId: block.id, choice }).catch(() => 0);
          answered.push({ surfaceId, componentId: block.id, choice, status });
          log(`  the person chose ${choice} on ${surfaceId} (HTTP ${status})`);
        }, 1500);
      }
    },
  };
}
