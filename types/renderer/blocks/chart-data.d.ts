/**
 * @param {any} c A Chart component.
 * @returns {ChartData}
 */
export function chartData(c: any): ChartData;
/**
 * The sum of the values that are numbers and not below zero: the whole a
 * donut's slices are parts of.
 * @param {Array<number | undefined>} values
 * @returns {number}
 */
export function wholeOf(values: Array<number | undefined>): number;
export type ChartData = {
    kind: "bar" | "line" | "area" | "donut";
    unit: string;
    caption: string;
    /**
     *   One value per label, `undefined` where a series has no point.
     */
    series: Array<{
        name: string;
        values: Array<number | undefined>;
    }>;
    /**
     * The points' labels in order of first appearance.
     */
    labels: string[];
};
