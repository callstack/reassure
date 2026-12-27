// Ref: https://github.com/v8/v8/blob/master/test/benchmarks/csuite/compare-baseline.py

const DEFAULT_PROBABILITY = 0.2;

// External fact: lower bounds of the two-sided p-value of the normal distribution for each z-score.
const TWO_SIDED_PROBABILITIES = [
  { minZScore: 2.575_829, probability: 0 },
  { minZScore: 2.326_348, probability: 0.01 },
  { minZScore: 2.170_091, probability: 0.02 },
  { minZScore: 2.053_749, probability: 0.03 },
  { minZScore: 1.959_964, probability: 0.04 },
  { minZScore: 1.880_793, probability: 0.05 },
  { minZScore: 1.811_91, probability: 0.06 },
  { minZScore: 1.750_686, probability: 0.07 },
  { minZScore: 1.695_397, probability: 0.08 },
  { minZScore: 1.644_853, probability: 0.09 },
  { minZScore: 1.281_551, probability: 0.1 },
];

export function computeZScore(baselineMean: number, baselineStdev: number, currentMean: number, currentRuns: number) {
  if (baselineStdev === 0) return 1000;

  return Math.abs((currentMean - baselineMean) / (baselineStdev / Math.sqrt(currentRuns)));
}

export function computeProbability(z: number) {
  const match = TWO_SIDED_PROBABILITIES.find(({ minZScore }) => z > minZScore);
  return match?.probability ?? DEFAULT_PROBABILITY;
}
