/**
 * Accepts an address only if it is a plain `https` URL with a host.
 * @param {string} text
 * @returns {URL | null}
 */
export function httpsUrl(text: string): URL | null;
/**
 * @param {string} src One line, or a few joined, of narrow Markdown.
 * @param {number} [depth]
 * @param {boolean} [inLink] Links do not nest.
 * @returns {Inline[]}
 */
export function parseInline(src: string, depth?: number, inLink?: boolean): Inline[];
/**
 * Splits text into paragraphs and lists. Lists are one level deep: an
 * indented item is a plain item of the same list, and an indented line
 * after an item carries on that item.
 * @param {string} src
 * @returns {Block[]}
 */
export function parseMarkdown(src: string): Block[];
/**
 * Narrow Markdown as DOM, for prose.
 * @param {string} src
 * @returns {DocumentFragment}
 */
export function renderMarkdown(src: string): DocumentFragment;
/**
 * Narrow Markdown on one line, for small fields (a list item, a detail).
 * @param {string} src
 * @returns {DocumentFragment}
 */
export function renderInline(src: string): DocumentFragment;
/**
 * Escapes a string so Markdown shows it as written: no emphasis, no links,
 * no images, no HTML.
 * @param {string} text
 * @returns {string}
 */
export function escapeMarkdown(text: string): string;
/**
 * Narrow Markdown written back out as safe Markdown: anything the parser
 * showed as plain text is escaped, so a host that renders the text form as
 * Markdown cannot be handed an image, a script link or HTML.
 * @param {string} src
 * @returns {string}
 */
export function toMarkdown(src: string): string;
/**
 * Like `toMarkdown`, for a field that must stay on one line.
 * @param {string} src
 * @returns {string}
 */
export function toInlineMarkdown(src: string): string;
export type Inline = {
    type: "text";
    text: string;
} | {
    type: "code";
    text: string;
} | {
    type: "strong" | "em";
    children: Inline[];
} | {
    type: "link";
    href: string;
    host: string;
    children: Inline[];
};
export type Block = {
    type: "p";
    lines: Inline[][];
} | {
    type: "ul" | "ol";
    start: number;
    items: Inline[][];
};
