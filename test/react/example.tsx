// Type-checked by `npm run typecheck`, never run: what a TypeScript React app
// writes, as seen through the package's own types ("agent-canvas/react" and
// friends resolve to types/ through package.json's `exports`).

import { useRef, useState } from "react";
import { AgentCanvas, useAgentCanvas } from "@agentfellows/canvas/react";
import type { AgentCanvasElement, AgentCanvasProps } from "@agentfellows/canvas/react";
import { flatten, answer } from "@agentfellows/canvas/kit";
import type { Block, CanvasActionDetail, DecisionBlock, Message, ShowAnswer, Theme } from "@agentfellows/canvas";
import { toText } from "@agentfellows/canvas";
import { DARK, themeCss } from "@agentfellows/canvas/theme";

const decision: DecisionBlock = {
  component: "Decision",
  question: "Which database should we use?",
  options: [
    { id: "pg", title: "Postgres" },
    { id: "sqlite", title: "SQLite" },
  ],
  recommended: "pg",
  why: "You already run it.",
};
const blocks: Block[] = [{ component: "Callout", tone: "warning", text: "Cannot be undone." }, decision];
const shown: ShowAnswer = { blocks };

// A block checked by its name: the type narrows.
function tableWidth(block: Block): number {
  return block.component === "Table" ? block.columns.length : 0;
}

export function Page({ messages }: { messages: Message[] }) {
  const [theme, setTheme] = useState<Theme>("follow-page");
  const [last, setLast] = useState<CanvasActionDetail | null>(null);
  const element = useRef<AgentCanvasElement>(null);
  const streaming = useAgentCanvas();
  const props: AgentCanvasProps = { answer: shown, theme };

  return (
    <div style={{ width: 360 }}>
      <AgentCanvas ref={element} messages={messages} theme={theme} className="canvas" style={{ maxWidth: "100%" }} onChoice={(detail) => setLast(detail)} settled={{ decision_1: "pg", decision_2: { choice: null, declined: true, note: "Not now." } }} />
      <AgentCanvas answer={shown} {...props} onChoice={(detail) => console.log(detail.name, detail.context.choice, detail.surfaceId)} />
      <AgentCanvas ref={streaming.ref} />
      <button onClick={() => streaming.receive(flatten(shown)[0])}>Send</button>
      <button onClick={() => element.current?.settle("decision_1", "sqlite")}>Settle</button>
      <button onClick={() => setTheme("light")}>{last?.context.choice ?? tableWidth(decision)}</button>

      {/* The tag itself type-checks too. */}
      <agent-canvas theme="dark" class="plain" style={{ display: "block" }} />

      {/* @ts-expect-error a theme the canvas does not have */}
      <AgentCanvas theme="sepia" />
      {/* @ts-expect-error messages is a list, not one message */}
      <AgentCanvas messages={flatten(shown)[0]} />
      {/* @ts-expect-error a block the catalog does not have */}
      <AgentCanvas answer={{ blocks: [{ component: "Gauge", value: 3 }] }} />
      {/* @ts-expect-error onChoice takes the event's detail */}
      <AgentCanvas onChoice={(detail: number) => detail} />
      {/* @ts-expect-error not a theme */}
      <agent-canvas theme="sepia" />
    </div>
  );
}

export const text: string = toText(flatten(shown));
export const css: string = themeCss();
export const dark: object = DARK;
export const checked = answer({ blocks });
