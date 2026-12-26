/**
 * Round tick values covering [min, max].
 * @param {number} min
 * @param {number} max
 * @param {number} wanted
 */
export function niceTicks(min: number, max: number, wanted?: number): number[];
/**
 * A shape for a point's marker, different for each series.
 * @param {number} series
 * @param {number} x
 * @param {number} y
 */
export function marker(series: number, x: number, y: number): SVGElement;
/**
 * Horizontal bars: each category's name on its own line above its bars, so
 * long names have the whole width and nothing is squeezed at 320 pixels.
 * @param {ChartData} d
 * @param {number} width
 */
export function drawBars(d: ChartData, width: number): SVGElement;
/**
 * @param {ChartData} d
 * @param {number} width
 * @param {boolean} filled Area rather than line.
 */
export function drawLines(d: ChartData, width: number, filled: boolean): SVGElement;
/**
 * @param {ChartData} d
 * @param {number} size The width and height, in pixels.
 */
export function drawDonut(d: ChartData, size: number): SVGElement;
export function seriesClass(index: number): string;
export function dashFor(series: number): string;
export type ChartData = import("./chart-data.js").ChartData;
