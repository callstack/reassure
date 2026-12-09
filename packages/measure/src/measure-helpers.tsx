import { performance } from 'perf_hooks';
import * as math from 'mathjs';
import * as logger from '@callstack/reassure-logger';
import type { MeasureResults } from './types';
import { findOutliers } from './outlier-helpers';

export interface RunResult {
  duration: number;
  count: number;
}

type ProcessRunResultsOptions = {
  warmupRuns: number;
  removeOutliers?: boolean;
};

export function processRunResults(inputResults: RunResult[], options: ProcessRunResultsOptions): MeasureResults {
  const warmupResults = inputResults.slice(0, options.warmupRuns);
  const runResults = inputResults.slice(options.warmupRuns);

  const { results, outliers } = options.removeOutliers ? findOutliers(runResults) : { results: runResults };

  const durations = results.map((result) => result.duration);
  const meanDuration = math.mean(...durations) as number;
  const stdevDuration = math.std(...durations);
  const warmupDurations = warmupResults.map((result) => result.duration);
  const outlierDurations = outliers?.map((result) => result.duration);

  const counts = runResults.map((result) => result.count);
  const meanCount = math.mean(...counts) as number;
  const stdevCount = math.std(...counts);

  return {
    runs: runResults.length,
    meanDuration,
    stdevDuration,
    durations,
    warmupDurations,
    outlierDurations,
    meanCount,
    stdevCount,
    counts,
  };
}

export function getCurrentTime() {
  return performance.now();
}

const SKIPPED_MESSAGE =
  '`measureFunction` and `measureAsyncFunction` are skipped in render count mode, because they do not produce render counts.';

/** Valid but empty results returned when function measurements are skipped. */
export function getSkippedMeasureResults(): MeasureResults {
  return {
    runs: 0,
    meanDuration: 0,
    stdevDuration: 0,
    durations: [],
    warmupDurations: [],
    meanCount: 0,
    stdevCount: 0,
    counts: [],
  };
}

export function warnFunctionMeasurementSkipped() {
  logger.warnOnce(SKIPPED_MESSAGE);
}
