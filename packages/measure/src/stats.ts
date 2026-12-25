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
  if (values.length === 0) {
    throw new Error('Cannot calculate the median of an empty array');
  }

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Median absolute deviation. */
export function mad(values: number[]): number {
  const center = median(values);
  return median(values.map((value) => Math.abs(value - center)));
}
