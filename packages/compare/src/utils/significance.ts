const PROBABILITY_WHEN_NO_Z_SCORE_MATCHES = 0.2;

const TWO_SIDED_PROBABILITIES_BY_DESCENDING_Z_SCORE = [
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

/**
 * Calculate z-score for given baseline and current performance results.
 *
 * Based on: https://github.com/v8/v8/blob/master/test/benchmarks/csuite/compare-baseline.py
 */
export function computeZScore(baselineMean: number, baselineStdev: number, currentMean: number, currentRuns: number) {
  if (baselineStdev === 0) return 1000;

  return Math.abs((currentMean - baselineMean) / (baselineStdev / Math.sqrt(currentRuns)));
}

/**
 * Compute statistical hypothesis probability based on z-score.
 *
 * Based on: https://github.com/v8/v8/blob/master/test/benchmarks/csuite/compare-baseline.py
 */
export function computeProbability(z: number) {
  const match = TWO_SIDED_PROBABILITIES_BY_DESCENDING_Z_SCORE.find(({ minZScore }) => z > minZScore);
  return match?.probability ?? PROBABILITY_WHEN_NO_Z_SCORE_MATCHES;
}
