// Lets `<agent-canvas>` type-check in a React app's JSX, when the element is
// used directly rather than through the `AgentCanvas` component. Loaded by
// importing "@agentfellows/canvas/react".

import type * as React from "react";
import type { AgentCanvas as AgentCanvasElement } from "../renderer/canvas.js";
import type { Theme } from "../renderer/types.js";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "agent-canvas": React.DetailedHTMLProps<React.HTMLAttributes<AgentCanvasElement>, AgentCanvasElement> & {
        /** The look of the canvas. Defaults to `dark`. */
        theme?: Theme;
        /** Custom elements take `class`, as in HTML. */
        class?: string;
      };
    }
  }
}
