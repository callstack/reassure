import { getDefaultRemoveOutliers, getDefaultRuns, getDefaultWarmupRuns, isRenderCountMode } from './config';
import type { MeasureResults } from './types';
import {
  type RunResult,
  getCurrentTime,
  prepareFunctionRun,
  getSkippedMeasureResults,
  processRunResults,
  warnFunctionMeasurementSkipped,
} from './measure-helpers';
import { showFlagsOutputIfNeeded, writeTestStats } from './output';
import { MeasureFunctionOptions } from './measure-function';

export interface MeasureAsyncFunctionOptions extends MeasureFunctionOptions {}

export async function measureAsyncFunction(
  fn: () => Promise<unknown>,
  options?: MeasureAsyncFunctionOptions
): Promise<MeasureResults> {
  if (isRenderCountMode()) {
    warnFunctionMeasurementSkipped();
    return getSkippedMeasureResults();
  }

  const stats = await measureAsyncFunctionInternal(fn, options);

  if (options?.writeFile !== false) {
    await writeTestStats(stats, 'async function');
  }

  return stats;
}

async function measureAsyncFunctionInternal(
  fn: () => Promise<unknown>,
  options?: MeasureAsyncFunctionOptions
): Promise<MeasureResults> {
  const runs = options?.runs ?? getDefaultRuns();
  const warmupRuns = options?.warmupRuns ?? getDefaultWarmupRuns();
  const removeOutliers = options?.removeOutliers ?? getDefaultRemoveOutliers();

  showFlagsOutputIfNeeded();

  const runResults: RunResult[] = [];
  for (let i = 0; i < runs + warmupRuns; i += 1) {
    await options?.beforeEach?.();
    prepareFunctionRun();

    const timeStart = getCurrentTime();
    await fn();
    const timeEnd = getCurrentTime();

    await options?.afterEach?.();

    const duration = timeEnd - timeStart;
    runResults.push({ duration, count: 1 });
  }

  return processRunResults(runResults, { warmupRuns, removeOutliers });
}
