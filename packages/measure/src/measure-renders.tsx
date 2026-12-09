import * as React from 'react';
import * as logger from '@callstack/reassure-logger';
import { config, getDefaultRuns, getDefaultWarmupRuns, isRenderCountMode, readEnvFlag } from './config';
import { RunResult, processRunResults } from './measure-helpers';
import { disableOwnerStacksIfNeeded } from './owner-stacks';
import { showFlagsOutputIfNeeded, writeTestStats } from './output';
import { applyRenderPolyfills, revertRenderPolyfills } from './polyfills';
import { ElementJsonTree, detectRedundantUpdates } from './redundant-renders';
import { resolveTestingLibrary, getTestingLibrary } from './testing-library';
import type { MeasureRendersResults } from './types';

logger.configure({
  verbose: readEnvFlag('REASSURE_VERBOSE'),
  silent: readEnvFlag('REASSURE_SILENT'),
});

export interface MeasureRendersOptions {
  runs?: number;
  warmupRuns?: number;
  removeOutliers?: boolean;
  wrapper?: React.ComponentType<{ children: React.ReactElement }>;
  scenario?: (screen: any) => Promise<any>;
  writeFile?: boolean;
  beforeEach?: () => Promise<void> | void;
  afterEach?: () => Promise<void> | void;
}

export async function measureRenders(
  ui: React.ReactElement,
  options?: MeasureRendersOptions
): Promise<MeasureRendersResults> {
  const stats = await measureRendersInternal(ui, options);

  if (options?.writeFile !== false) {
    await writeTestStats(stats, 'render');
  }

  return stats;
}

/**
 * @deprecated The `measurePerformance` function has been renamed to `measureRenders`. The `measurePerformance` alias is now deprecated and will be removed in future releases.
 */
export async function measurePerformance(
  ui: React.ReactElement,
  options?: MeasureRendersOptions
): Promise<MeasureRendersResults> {
  logger.warnOnce(
    'The `measurePerformance` function has been renamed to `measureRenders`.\n\nThe `measurePerformance` alias is now deprecated and will be removed in future releases.'
  );

  return await measureRenders(ui, options);
}

async function measureRendersInternal(
  ui: React.ReactElement,
  options?: MeasureRendersOptions
): Promise<MeasureRendersResults> {
  const runs = options?.runs ?? getDefaultRuns();
  const scenario = options?.scenario;
  const warmupRuns = options?.warmupRuns ?? getDefaultWarmupRuns();
  const removeOutliers = options?.removeOutliers ?? config.removeOutliers;
  const renderCountMode = isRenderCountMode();

  const { render, cleanup } = resolveTestingLibrary();
  const testingLibrary = getTestingLibrary();

  disableOwnerStacksIfNeeded();
  showFlagsOutputIfNeeded();
  applyRenderPolyfills();

  const runResults: RunResult[] = [];
  const renderJsonTrees: ElementJsonTree[] = [];
  let initialRenderCount = 0;

  for (let iteration = 0; iteration < runs + warmupRuns; iteration += 1) {
    await options?.beforeEach?.();

    let duration = 0;
    let count = 0;
    let renderResult: any = null;

    const captureRenderDetails = () => {
      // We capture render details only on the first run
      if (iteration !== 0) {
        return;
      }

      // Initial render did not finish yet, so there is no "render" result yet and we cannot analyze the element tree.
      if (renderResult == null) {
        initialRenderCount += 1;
        return;
      }

      if (testingLibrary === 'react-native') {
        renderJsonTrees.push(renderResult.toJSON());
      }
    };

    const handleRender = (_id: string, _phase: string, actualDuration: number) => {
      duration += actualDuration;
      count += 1;

      captureRenderDetails();
    };

    const uiToRender = buildUiToRender(ui, handleRender, options?.wrapper);
    renderResult = await render(uiToRender);
    captureRenderDetails();

    if (scenario) {
      await scenario(renderResult);
    }

    await cleanup();
    // Garbage collection only stabilizes durations, so render count mode skips it.
    if (!renderCountMode) {
      global.gc?.();
    }

    await options?.afterEach?.();

    runResults.push({ duration, count });
  }

  revertRenderPolyfills();

  return {
    ...processRunResults(runResults, { warmupRuns, removeOutliers }),
    issues: {
      initialUpdateCount: initialRenderCount - 1,
      redundantUpdates: detectRedundantUpdates(renderJsonTrees, initialRenderCount),
    },
  };
}

export function buildUiToRender(
  ui: React.ReactElement,
  onRender: React.ProfilerOnRenderCallback,
  Wrapper?: React.ComponentType<{ children: React.ReactElement }>
) {
  const uiWithProfiler = (
    <React.Profiler id="REASSURE_ROOT" onRender={onRender}>
      {ui}
    </React.Profiler>
  );

  return Wrapper ? <Wrapper>{uiWithProfiler}</Wrapper> : uiWithProfiler;
}
