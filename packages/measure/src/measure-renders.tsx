import * as logger from '@callstack/reassure-logger';
import * as React from 'react';
import {
  getDefaultRemoveOutliers,
  getDefaultRuns,
  getDefaultWarmupRuns,
  isRenderCountMode,
  readEnvFlag,
} from './config';
import { type RunResult, processRunResults } from './measure-helpers';
import { showFlagsOutputIfNeeded, writeTestStats } from './output';
import { disableOwnerStacksIfNeeded } from './owner-stacks';
import { applyRenderPolyfills, revertRenderPolyfills } from './polyfills';
import { type ElementJsonTree, detectRedundantUpdates } from './redundant-renders';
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
  // oxlint-disable-next-line typescript/no-explicit-any -- `unknown` would break the scenarios of users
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

type RenderResultWithJson = { toJSON: () => ElementJsonTree };

async function measureRendersInternal(
  ui: React.ReactElement,
  options?: MeasureRendersOptions
): Promise<MeasureRendersResults> {
  const { runs, warmupRuns, removeOutliers } = resolveRunOptions(options);
  const scenario = options?.scenario;
  const shouldCollectGarbageBetweenRuns = !isRenderCountMode();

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
    let renderResult: RenderResultWithJson | null = null;

    const captureRenderDetailsOnFirstRun = () => {
      if (iteration !== 0) {
        return;
      }

      // External fact: React reports the initial render before `render()` returns, so there is no element tree yet.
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

      captureRenderDetailsOnFirstRun();
    };

    const uiToRender = buildUiToRender(ui, handleRender, options?.wrapper);
    // oxlint-disable-next-line typescript/no-unsafe-assignment -- custom render functions are not typed
    renderResult = await render(uiToRender);
    captureRenderDetailsOnFirstRun();

    if (scenario) {
      await scenario(renderResult);
    }

    await cleanup();
    if (shouldCollectGarbageBetweenRuns) {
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

function resolveRunOptions(options?: MeasureRendersOptions) {
  return {
    runs: options?.runs ?? getDefaultRuns(),
    warmupRuns: options?.warmupRuns ?? getDefaultWarmupRuns(),
    removeOutliers: options?.removeOutliers ?? getDefaultRemoveOutliers(),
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
