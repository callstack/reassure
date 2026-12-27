// Ref: https://github.com/sharkdp/hyperfine/blob/3b0918511aee4d6f8860bb663cb7a7af57bc3814/src/outlier_detection.rs

import { mad, median } from './stats';

// External fact: 1.4826 converts the median absolute deviation (MAD) to an estimate of the standard deviation.
const MAD_TO_STANDARD_DEVIATION = 1.4826;
const MAX_STANDARD_DEVIATIONS = 10;
const OUTLIER_THRESHOLD = MAD_TO_STANDARD_DEVIATION * MAX_STANDARD_DEVIATIONS;

type OutlierResult<T> = {
  results: T[];
  outliers: T[];
};

export function findOutliers<T extends { duration: number }>(items: T[]): OutlierResult<T> {
  if (items.length <= 1) {
    return {
      results: items,
      outliers: [],
    };
  }

  const durations = items.map(({ duration }) => duration);

  const medianDuration = median(durations);
  const madDuration = mad(durations, medianDuration);

  return items.reduce<OutlierResult<T>>(
    (acc, result) => {
      const modifiedZScore = (result.duration - medianDuration) / (madDuration > 0 ? madDuration : Number.EPSILON);

      if (Math.abs(modifiedZScore) > OUTLIER_THRESHOLD) {
        acc.outliers.push(result);
      } else {
        acc.results.push(result);
      }

      return acc;
    },
    {
      results: [],
      outliers: [],
    }
  );
}
