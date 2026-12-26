// Gives react/index.js the "react" it imports, from the global that React's
// browser build defines, so the browser check needs no bundler. Only what
// react/index.js uses is exported.

const React = /** @type {any} */ (globalThis).React;
export default React;
export const { createElement, forwardRef, useCallback, useEffect, useMemo, useRef } = React;
