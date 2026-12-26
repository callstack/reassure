/** Keep `mean` and `std` the same as in `packages/measure/src/stats.ts`. */
export function mean(values: number[]): number {
  if (values.length === 0) {
    throw new Error('Cannot calculate the mean of an empty array');
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Sample standard deviation. Returns 0 for a single value. */
export function std(values: number[]): number {
  const average = mean(values);
  if (values.length === 1) return 0;

  const sumOfSquares = values.reduce((sum, value) => sum + (value - average) ** 2, 0);
  return Math.sqrt(sumOfSquares / (values.length - 1));
}
