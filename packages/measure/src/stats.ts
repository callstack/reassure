// `mean` and `std` are also in `packages/compare/src/utils/stats.ts`. Keep both copies the same.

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

export function median(values: number[]): number {
  return sortAndGetMedian(new Float64Array(values));
}

/** Median absolute deviation. Pass `center` if you already have the median. */
export function mad(values: number[], center: number = median(values)): number {
  const deviations = new Float64Array(values.length);
  for (let i = 0; i < values.length; i += 1) {
    deviations[i] = Math.abs(values[i] - center);
  }

  return sortAndGetMedian(deviations);
}

/** Sorts in place. Typed arrays sort by number without a comparator, which is much faster. */
function sortAndGetMedian(values: Float64Array): number {
  if (values.length === 0) {
    throw new Error('Cannot calculate the median of an empty array');
  }

  values.sort();
  const middle = Math.floor(values.length / 2);
  return values.length % 2 === 1 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}
