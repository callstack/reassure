export function mean(values: number[]): number {
  if (values.length === 0) {
    throw new Error('Cannot calculate the mean of an empty array');
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function std(values: number[]): number {
  const average = mean(values);
  if (values.length === 1) return 0;

  const sumOfSquares = values.reduce((sum, value) => sum + (value - average) ** 2, 0);
  return Math.sqrt(sumOfSquares / (values.length - 1));
}

export function median(values: number[]): number {
  return sortInPlaceAndGetMedian(new Float64Array(values));
}

export function mad(values: number[], precomputedMedian: number = median(values)): number {
  const deviations = new Float64Array(values.length);
  for (let i = 0; i < values.length; i += 1) {
    deviations[i] = Math.abs(values[i] - precomputedMedian);
  }

  return sortInPlaceAndGetMedian(deviations);
}

function sortInPlaceAndGetMedian(values: Float64Array): number {
  if (values.length === 0) {
    throw new Error('Cannot calculate the median of an empty array');
  }

  // External fact: typed arrays sort by number without a comparator, which is much faster.
  values.sort();
  const middle = Math.floor(values.length / 2);
  return values.length % 2 === 1 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}
