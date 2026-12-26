/**
 * One block as A2UI's flat list holds it: an identifier, the block's name
 * in `component`, and its own properties.
 */
export type Component = {
    id: string;
    component: string;
    [property: string]: any;
};
/**
 * One A2UI message. Only the three the canvas acts on are named here.
 */
export type Message = {
    version?: string;
    createSurface?: {
        surfaceId: string;
        catalogId?: string;
    };
    updateComponents?: {
        surfaceId: string;
        components: Component[];
    };
    deleteSurface?: {
        surfaceId: string;
    };
    [other: string]: any;
};
/**
 * What a block's draw function is given.
 */
export type BlockContext = {
    surfaceId: string;
    /**
     * The block's identifier.
     */
    id: string;
    /**
     * How many sections it sits inside.
     */
    depth: number;
    /**
     * The answer already given, if any.
     */
    settled: ChoiceContext | undefined;
    /**
     * Tells the canvas the person answered.
     */
    choose: (answer: ChoiceContext) => void;
};
/**
 * What a block's draw function gives back: its element, and for a block
 * that holds others, the element their slots go into.
 */
export type Built = {
    el: HTMLElement;
    into?: HTMLElement;
};
export type BlockRenderer = (component: Component, ctx: BlockContext) => Built;
export type Tone = "info" | "success" | "warning" | "danger";
export type Status = "todo" | "doing" | "done" | "blocked";
/**
 * A titled group; the only block that holds others.
 */
export type SectionBlock = {
    component: "Section";
    title: string;
    children: Block[];
};
/**
 * Prose in a narrow Markdown.
 */
export type TextBlock = {
    component: "Text";
    text: string;
};
/**
 * A note the person should notice.
 */
export type CalloutBlock = {
    component: "Callout";
    tone: Tone;
    title?: string;
    text: string;
};
/**
 * A few short labels.
 */
export type TagsBlock = {
    component: "Tags";
    items: {
        label: string;
        tone?: Tone | "neutral";
    }[];
};
/**
 * A marked passage, with why it matters.
 */
export type HighlightBlock = {
    component: "Highlight";
    text: string;
    note?: string;
};
/**
 * Labelled values to read at a glance.
 */
export type KeyFactsBlock = {
    component: "KeyFacts";
    items: {
        label: string;
        value: string;
        hint?: string;
    }[];
};
/**
 * Rows and columns.
 */
export type TableBlock = {
    component: "Table";
    columns: {
        key: string;
        label: string;
        align?: "start" | "center" | "end";
        format?: "text" | "number" | "currency" | "percent" | "date";
    }[];
    rows: Record<string, unknown>[];
    caption?: string;
};
/**
 * Numbers as a picture.
 */
export type ChartBlock = {
    component: "Chart";
    kind: "bar" | "line" | "area" | "donut";
    series: {
        name: string;
        points: {
            label: string;
            value: number;
        }[];
    }[];
    unit?: string;
    caption?: string;
};
/**
 * Things to do, in order.
 */
export type StepsBlock = {
    component: "Steps";
    items: {
        title: string;
        detail?: string;
        status?: Status;
        owner?: string;
    }[];
};
/**
 * What happened, or will, and when.
 */
export type TimelineBlock = {
    component: "Timeline";
    events: {
        when: string;
        title: string;
        detail?: string;
        tone?: Tone;
    }[];
};
/**
 * A plan in stages.
 */
export type MilestonesBlock = {
    component: "Milestones";
    items: {
        title: string;
        due?: string;
        deliverables?: string[];
        status?: Status;
    }[];
};
/**
 * How far something has come.
 */
export type ProgressBlock = {
    component: "Progress";
    label: string;
    value: number;
    max?: number;
};
/**
 * A choice for the person, with a recommendation.
 */
export type DecisionBlock = {
    component: "Decision";
    question: string;
    options: {
        id: string;
        title: string;
        summary?: string;
        pros?: string[];
        cons?: string[];
    }[];
    recommended: string;
    why: string;
};
/**
 * Whether to go on.
 */
export type ConfirmBlock = {
    component: "Confirm";
    question: string;
    consequence?: string;
    recommended: "proceed" | "stop";
};
/**
 * Any of the catalog's blocks.
 */
export type Block = SectionBlock | TextBlock | CalloutBlock | TagsBlock | HighlightBlock | KeyFactsBlock | TableBlock | ChartBlock | StepsBlock | TimelineBlock | MilestonesBlock | ProgressBlock | DecisionBlock | ConfirmBlock;
/**
 * An answer in the nested form the `show` tool takes. `flatten` turns it into
 * A2UI messages.
 */
export type ShowAnswer = {
    blocks: Block[];
};
/**
 * The look of a canvas: its own dark, its own light, or the page's colors and font.
 */
export type Theme = "dark" | "light" | "follow-page";
/**
 * A person's answer to a Decision or a Confirm: an option, or none of them,
 * and optionally a short note in their own words. `choice` is an option's
 * `id` for a Decision, and `proceed` or `stop` for a Confirm. "None of these"
 * (a Decision only) has `choice: null` and `declined: true`. `note` is plain
 * text, trimmed, at most 1,000 characters, and left out when empty.
 */
export type ChoiceContext = {
    choice: string;
    declined?: false;
    note?: string;
} | {
    choice: null;
    declined: true;
    note?: string;
};
/**
 * What the `canvas-action` event carries in `detail` when the person answers.
 */
export type CanvasActionDetail = {
    name: "decide" | "confirm";
    surfaceId: string;
    sourceComponentId: string;
    context: ChoiceContext;
};
