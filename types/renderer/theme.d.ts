/**
 * The CSS that sets the tokens for the three themes. Dark, the site's look,
 * is the default, so a canvas with no `theme` attribute, or an unknown one,
 * is dark.
 * @returns {string}
 */
export function themeCss(): string;
/**
 * What each token is for. The values are in the three maps below.
 * @type {Record<string, string>}
 */
export const TOKENS: Record<string, string>;
/** The values that do not change with the colour scheme. */
export const SHARED: {
    "--canvas-font": string;
    "--canvas-font-heading": string;
    "--canvas-font-mono": string;
    "--canvas-font-size": string;
    "--canvas-line-height": string;
    "--canvas-padding": string;
    "--canvas-radius": string;
    "--canvas-radius-sm": string;
    "--canvas-space": string;
    "--canvas-transition": string;
    "--canvas-shadow": string;
};
/**
 * The site's dark mode, and the canvas's default. Ground, paper and greys
 * are the site's own; the primary button is white with dark text, as on the
 * site; links are the site's blue. Pairs are checked for WCAG AA by
 * `test/theme.test.js`.
 */
export const DARK: {
    "--canvas-series-1": string;
    "--canvas-series-2": string;
    "--canvas-series-3": string;
    "--canvas-series-4": string;
    "--canvas-series-5": string;
    "--canvas-series-6": string;
    "--canvas-series-7": string;
    "--canvas-series-8": string;
    "--canvas-background": string;
    "--canvas-text": string;
    "--canvas-text-muted": string;
    "--canvas-surface": string;
    "--canvas-surface-alt": string;
    "--canvas-surface-solid": string;
    "--canvas-border": string;
    "--canvas-border-strong": string;
    "--canvas-accent": string;
    "--canvas-accent-text": string;
    "--canvas-accent-ink": string;
    "--canvas-accent-soft": string;
    "--canvas-focus": string;
};
/** The site's light mode, checked the same way. */
export const LIGHT: {
    "--canvas-series-1": string;
    "--canvas-series-2": string;
    "--canvas-series-3": string;
    "--canvas-series-4": string;
    "--canvas-series-5": string;
    "--canvas-series-6": string;
    "--canvas-series-7": string;
    "--canvas-series-8": string;
    "--canvas-background": string;
    "--canvas-text": string;
    "--canvas-text-muted": string;
    "--canvas-surface": string;
    "--canvas-surface-alt": string;
    "--canvas-surface-solid": string;
    "--canvas-border": string;
    "--canvas-border-strong": string;
    "--canvas-accent": string;
    "--canvas-accent-text": string;
    "--canvas-accent-ink": string;
    "--canvas-accent-soft": string;
    "--canvas-focus": string;
};
/**
 * The page-following theme. Font and text colour are the page's own.
 * Surfaces are shades of the text colour, so they suit any page. The tones
 * are mid-strength colours that read on light and on dark; their text
 * colour is the tone mixed toward the page's text colour.
 */
export const FOLLOW_PAGE: {
    "--canvas-series-1": string;
    "--canvas-series-2": string;
    "--canvas-series-3": string;
    "--canvas-series-4": string;
    "--canvas-series-5": string;
    "--canvas-series-6": string;
    "--canvas-series-7": string;
    "--canvas-series-8": string;
    "--canvas-shadow": string;
    "--canvas-font": string;
    "--canvas-font-heading": string;
    "--canvas-font-size": string;
    "--canvas-background": string;
    "--canvas-padding": string;
    "--canvas-text": string;
    "--canvas-text-muted": string;
    "--canvas-surface": string;
    "--canvas-surface-alt": string;
    "--canvas-surface-solid": string;
    "--canvas-border": string;
    "--canvas-border-strong": string;
    "--canvas-accent": string;
    "--canvas-accent-text": string;
    "--canvas-accent-ink": string;
    "--canvas-accent-soft": string;
    "--canvas-focus": string;
};
