import { performance } from 'node:perf_hooks';
import * as logger from '@callstack/reassure-logger';
import { isInstructionCountMode } from './config';
import { readInstructionClock } from './instruction-clock';
import { findOutliers } from './outlier-helpers';
import { mean, std } from './stats';
import type { MeasureResults } from './types';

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
  const meanDuration = mean(durations);
  const stdevDuration = std(durations);
  const warmupDurations = warmupResults.map((result) => result.duration);
  const outlierDurations = outliers?.map((result) => result.duration);

  const counts = runResults.map((result) => result.count);
  const meanCount = mean(counts);
  const stdevCount = std(counts);

  return {
    // oxlint-disable-next-line typescript/no-deprecated -- users can still read `runs`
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
  return isInstructionCountMode() ? readInstructionClock() : performance.now();
}

export function prepareFunctionRun() {
  if (isInstructionCountMode()) {
    // External fact: a major GC also drops compiled bytecode and inline caches, so every run would start cold.
    global.gc?.({ type: 'minor' });
  }
}

const SKIPPED_MESSAGE =
  '`measureFunction` and `measureAsyncFunction` are skipped in render count mode, because they do not produce render counts.';

export function getSkippedMeasureResults(): MeasureResults {
  return {
    // oxlint-disable-next-line typescript/no-deprecated -- users can still read `runs`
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
