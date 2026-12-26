// What a run did, counted from its tool calls.

/**
 * How `show` answered.
 * @param {string} text
 * @param {boolean} isError
 * @returns {"ok" | "repair" | "fallback"}
 */
export function classifyShow(text, isError) {
  if (isError) return "repair";
  return /plain text instead/.test(text) ? "fallback" : "ok";
}

/**
 * @typedef {{ name: string, input: any, text: string, isError: boolean }} Call
 */

/**
 * @param {Call[]} calls The tool calls, in order, with their results.
 * @param {boolean} asksQuestion Whether the task is one the person should answer.
 */
export function tally(calls, asksQuestion) {
  const shows = calls.filter((c) => c.name === "show").map((c) => ({ ...c, outcome: classifyShow(c.text, c.isError) }));
  const waits = calls.filter((c) => c.name === "await_choice");
  const firstTry = shows.length > 0 && shows[0].outcome === "ok";
  const fellBack = shows.some((s) => s.outcome === "fallback");
  const repaired = !firstTry && !fellBack && shows.some((s) => s.outcome === "ok");
  const drew = shows.some((s) => s.outcome === "ok" || s.outcome === "fallback");
  const received = waits.find((w) => /^You asked: .* The person chose: /.test(w.text));
  return {
    show_calls: shows.length,
    await_choice_calls: waits.length,
    valid_first_try: firstTry,
    repaired,
    fell_back: fellBack,
    drew_something: drew,
    choice_round_trip: asksQuestion ? (received ? "yes" : "no") : "not asked",
    choice_message: received?.text ?? null,
  };
}
