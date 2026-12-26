// Builds the result catalog's two schema files from one list of blocks, so
// the flat form (results.json, A2UI's shape) and the nested form (show.json,
// what the `show` tool takes) can never drift apart.
//
//   node catalog/build.mjs           writes results.json and show.json
//   node catalog/build.mjs --check   fails if the files on disk are stale
//
// Only `Section` holds other blocks. In the flat form it lists their IDs, as
// every A2UI container does. In the nested form it holds the blocks
// themselves, which is the shape models write most reliably.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// The limits from RFC 0001, "Security considerations". JSON Schema can hold
// each one except the total of points over all series of a chart and the
// total of blocks nested inside sections, which the kit checks as well.
const LIMITS = { blocks: 200, rows: 500, points: 1000, string: 10000 };

const CATALOG_ID = "https://agentfellows.dev/canvas/catalogs/results/v2/catalog.json";
const SHOW_ID = "https://agentfellows.dev/canvas/catalogs/results/v2/show.json";

/** A string of at most 10,000 characters. */
const str = (description) => ({ type: "string", maxLength: LIMITS.string, description });
const shortStr = (description) => ({ type: "string", maxLength: 200, description });
const strList = (description, max = 50) => ({
  type: "array",
  maxItems: max,
  description,
  items: { type: "string", maxLength: LIMITS.string },
});
const tone = (values, description) => ({ type: "string", enum: values, description });
const TONES = ["info", "success", "warning", "danger"];
const STATUSES = ["todo", "doing", "done", "blocked"];

/**
 * An object with a fixed set of properties. Extra properties are refused, so
 * a misspelt property is caught instead of silently not drawn.
 */
function obj(properties, required) {
  return { type: "object", properties, required, additionalProperties: false };
}

/**
 * The blocks, in the order of RFC 0001's table. `children` marks the one
 * property that differs between the flat and the nested form.
 */
const BLOCKS = {
  Section: {
    description:
      "A titled group of blocks. The only block that holds other blocks. Use it to give a long answer parts, each with a heading.",
    properties: {
      title: shortStr("The heading of the group."),
      children: "children",
    },
    required: ["title", "children"],
  },
  Text: {
    description:
      "Prose. Narrow Markdown only: **bold**, *italic*, `code`, lists with '- ' and https links. No headings (use Section), no images, no tables (use Table).",
    properties: { text: str("The text, in narrow Markdown.") },
    required: ["text"],
  },
  Callout: {
    description: "A note the person should notice: a fact, a good result, a risk or a blocker.",
    properties: {
      tone: tone(TONES, "How serious it is: info, success, warning or danger."),
      title: shortStr("A few words naming the note."),
      text: str("What the person should know."),
    },
    required: ["tone", "text"],
  },
  Tags: {
    description: "A few short labels, such as a status, an owner or a category.",
    properties: {
      items: {
        type: "array",
        minItems: 1,
        maxItems: 50,
        items: obj(
          {
            label: shortStr("The label."),
            tone: tone(["neutral", ...TONES], "Optional. Defaults to neutral."),
          },
          ["label"],
        ),
      },
    },
    required: ["items"],
  },
  Highlight: {
    description: "A passage worth marking, with a note on why it matters. Use it to quote a line from the source material.",
    properties: {
      text: str("The passage, as it appears in the source."),
      note: str("Why it is marked."),
    },
    required: ["text"],
  },
  KeyFacts: {
    description: "A few labelled values to read at a glance, such as totals, dates or counts.",
    properties: {
      items: {
        type: "array",
        minItems: 1,
        maxItems: 50,
        items: obj(
          {
            label: shortStr("What the value is."),
            value: shortStr("The value, written as it should be shown."),
            hint: shortStr("Optional. A short line of context."),
          },
          ["label", "value"],
        ),
      },
    },
    required: ["items"],
  },
  Table: {
    description: "Rows and columns, for comparing things on the same measures.",
    properties: {
      columns: {
        type: "array",
        minItems: 1,
        maxItems: 30,
        description: "The columns, in order. `key` names the property each row holds for it.",
        items: obj(
          {
            key: { type: "string", maxLength: 100, description: "The property of each row this column shows." },
            label: shortStr("The column heading."),
            align: tone(["start", "center", "end"], "Use end for numbers."),
            format: tone(["text", "number", "currency", "percent", "date"], "How to show values. Defaults to text."),
          },
          ["key", "label"],
        ),
      },
      rows: {
        type: "array",
        maxItems: LIMITS.rows,
        description: "One object per row, with a value for each column key.",
        items: {
          type: "object",
          additionalProperties: {
            type: ["string", "number", "boolean", "null"],
            maxLength: LIMITS.string,
          },
        },
      },
      caption: shortStr("Optional. What the table shows."),
    },
    required: ["columns", "rows"],
  },
  Chart: {
    description: "Numbers as a picture: bars to compare, a line or area for change over time, a donut for parts of a whole.",
    properties: {
      kind: tone(["bar", "line", "area", "donut"], "The kind of chart."),
      series: {
        type: "array",
        minItems: 1,
        maxItems: 10,
        description: "One or more named series. A donut takes one.",
        items: obj(
          {
            name: shortStr("The series name."),
            points: {
              type: "array",
              minItems: 1,
              maxItems: LIMITS.points,
              items: obj({ label: shortStr("The point's label, such as a name or a date."), value: { type: "number" } }, [
                "label",
                "value",
              ]),
            },
          },
          ["name", "points"],
        ),
      },
      unit: shortStr("Optional. The unit of the values, such as 'USD' or 'ms'."),
      caption: shortStr("Optional. What the chart shows."),
    },
    required: ["kind", "series"],
  },
  Steps: {
    description: "Things to do, in order, each with a status. Use it for a checklist or a procedure.",
    properties: {
      items: {
        type: "array",
        minItems: 1,
        maxItems: 100,
        items: obj(
          {
            title: shortStr("The step."),
            detail: str("Optional. How, or why."),
            status: tone(STATUSES, "Defaults to todo."),
            owner: shortStr("Optional. Who does it."),
          },
          ["title"],
        ),
      },
    },
    required: ["items"],
  },
  Timeline: {
    description: "What happened, or will happen, and when, in time order.",
    properties: {
      events: {
        type: "array",
        minItems: 1,
        maxItems: 100,
        items: obj(
          {
            when: shortStr("The time or date, as it should be shown."),
            title: shortStr("What happened."),
            detail: str("Optional. More about it."),
            tone: tone(TONES, "Optional. Marks an event that matters, such as a failure or a recovery."),
          },
          ["when", "title"],
        ),
      },
    },
    required: ["events"],
  },
  Milestones: {
    description: "A plan broken into stages, each with a due date and what it delivers.",
    properties: {
      items: {
        type: "array",
        minItems: 1,
        maxItems: 50,
        items: obj(
          {
            title: shortStr("The milestone."),
            due: shortStr("Optional. When it is due, as it should be shown."),
            deliverables: strList("Optional. What exists when it is done."),
            status: tone(STATUSES, "Defaults to todo."),
          },
          ["title"],
        ),
      },
    },
    required: ["items"],
  },
  Progress: {
    description: "How far something has come, as a value out of a maximum.",
    properties: {
      label: shortStr("What is measured."),
      value: { type: "number", minimum: 0, description: "How far it has come." },
      max: { type: "number", exclusiveMinimum: 0, description: "The full amount. Defaults to 100." },
    },
    required: ["label", "value"],
  },
  Decision: {
    description:
      "A choice for the person to make, with your recommendation. Give two or three options and recommend exactly one of them; each option says what follows if it is chosen. The canvas adds a \"None of these\" choice and a note field itself, so never add your own. The pick comes back to you as the person's next message. `recommended` must be one of the option ids.",
    properties: {
      question: shortStr("The question, as the person would ask it."),
      options: {
        type: "array",
        minItems: 2,
        maxItems: 3,
        items: obj(
          {
            id: { type: "string", pattern: "^[A-Za-z0-9_-]{1,40}$", description: "A short identifier, unique among the options." },
            title: shortStr("The option's name. Never a way out such as \"None of these\": the canvas adds that."),
            summary: str("Optional but best given. What follows if the person chooses this option."),
            pros: strList("Optional. Reasons for it.", 10),
            cons: strList("Optional. Reasons against it.", 10),
          },
          ["id", "title"],
        ),
      },
      recommended: { type: "string", description: "The id of the option you recommend." },
      why: str("Why you recommend it."),
    },
    required: ["question", "options", "recommended", "why"],
  },
  Confirm: {
    description: "A question about whether to go on, with what happens if the person does. Use it before something hard to undo.",
    properties: {
      question: shortStr("The question, such as 'Ship the release now?'."),
      consequence: str("Optional. What happens if the person goes on."),
      recommended: tone(["proceed", "stop"], "What you recommend."),
    },
    required: ["question", "recommended"],
  },
};

/** One block's schema in the flat form. */
function flatBlock(name, block) {
  const properties = { component: { const: name } };
  for (const [key, value] of Object.entries(block.properties)) {
    properties[key] =
      value === "children"
        ? {
            type: "array",
            maxItems: LIMITS.blocks,
            description: "The ids of the blocks inside this one, in order.",
            items: { $ref: "common_types.json#/$defs/ComponentId" },
          }
        : value;
  }
  return {
    type: "object",
    description: block.description,
    // `id` and the other fields every A2UI component carries come from
    // ComponentCommon. unevaluatedProperties then refuses anything else.
    allOf: [{ $ref: "common_types.json#/$defs/ComponentCommon" }],
    properties,
    required: ["component", ...block.required],
    unevaluatedProperties: false,
  };
}

/** One block's schema in the nested form: no id, and children are blocks. */
function nestedBlock(name, block) {
  const properties = { component: { const: name } };
  for (const [key, value] of Object.entries(block.properties)) {
    properties[key] =
      value === "children"
        ? {
            type: "array",
            maxItems: LIMITS.blocks,
            description: "The blocks inside this one, in order.",
            items: { $ref: "#/$defs/block" },
          }
        : value;
  }
  return {
    type: "object",
    description: block.description,
    properties,
    required: ["component", ...block.required],
    additionalProperties: false,
  };
}

// Appended to the catalog's instructions only, since the flat form is the
// one that needs ids. The `show` tool's own description carries the nested
// form's note instead.
const FLAT_NOTE = `
## How to send blocks

Every block is a component with an \`id\` and a \`component\` name. One block has the id \`root\`; it is where the canvas starts drawing. A \`Section\` lists the ids of the blocks inside it in \`children\`. Every other block must be reachable from \`root\`.
`;

/** @returns {{ results: object, show: object }} */
export function build() {
  const instructions = readFileSync(join(here, "instructions.md"), "utf8");
  const names = Object.keys(BLOCKS);

  const results = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: CATALOG_ID,
    protocolVersion: "1.0",
    title: "agent-canvas result catalog",
    description:
      "Blocks named for what an agent's answer means: a decision, a plan, a timeline, a table, a warning. The host draws them in its own theme.",
    catalogId: CATALOG_ID,
    instructions: instructions + FLAT_NOTE,
    components: Object.fromEntries(names.map((n) => [n, flatBlock(n, BLOCKS[n])])),
    // This version has no functions: every property is a literal. A2UI's
    // data bindings add nothing to an answer that is sent once, whole.
    functions: {},
    $defs: {
      anyComponent: {
        oneOf: names.map((n) => ({ $ref: `#/components/${n}` })),
        discriminator: { propertyName: "component" },
      },
      anyFunction: { oneOf: [{ not: {} }] },
    },
  };

  const show = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: SHOW_ID,
    title: "agent-canvas show tool input",
    description: "The input of the `show` tool: the answer's blocks, nested.",
    type: "object",
    properties: {
      blocks: {
        type: "array",
        minItems: 1,
        maxItems: LIMITS.blocks,
        description: "The blocks of the answer, top to bottom.",
        items: { $ref: "#/$defs/block" },
      },
    },
    required: ["blocks"],
    additionalProperties: false,
    $defs: {
      block: {
        // `type` first: ajv's discriminator looks only at objects, so
        // without it a block that is a string or a number would pass.
        type: "object",
        oneOf: names.map((n) => ({ $ref: `#/$defs/${n}` })),
        discriminator: { propertyName: "component" },
      },
      ...Object.fromEntries(names.map((n) => [n, nestedBlock(n, BLOCKS[n])])),
    },
  };

  return { results, show };
}

const files = { "results.json": "results", "show.json": "show" };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const built = build();
  let stale = false;
  for (const [file, key] of Object.entries(files)) {
    const text = JSON.stringify(built[key], null, 2) + "\n";
    const path = join(here, file);
    if (process.argv.includes("--check")) {
      let current = "";
      try {
        current = readFileSync(path, "utf8");
      } catch {}
      if (current !== text) {
        console.error(`${file} is out of date: run node catalog/build.mjs`);
        stale = true;
      }
    } else {
      writeFileSync(path, text);
      console.log(`wrote ${file}`);
    }
  }
  if (stale) process.exit(1);
}
