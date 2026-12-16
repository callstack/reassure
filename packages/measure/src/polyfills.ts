import { isInstructionCountMode } from './config';
import { getCurrentTime } from './measure-helpers';
import { getTestingLibrary } from './testing-library';

export function applyRenderPolyfills() {
  if (shouldPolyfillPerformanceNow()) {
    polyfillPerformanceNow();
  }
}

export function revertRenderPolyfills() {
  if (shouldPolyfillPerformanceNow()) {
    restorePerformanceNow();
  }
}

/**
 * React uses `performance.now()` in `Scheduler` to measure component render time, which `React.Profiler` reports.
 * https://github.com/facebook/react/blob/45804af18d589fd2c181f3b020f07661c46b73ea/packages/scheduler/src/forks/Scheduler.js#L59
 *
 * React Native Jest preset mocks the global.performance object, with `now()` method being `Date.now()`, so it is
 * replaced with the real clock.
 * Ref: https://github.com/facebook/react-native/blob/3dfe22bd27429a43b4648c597b71f7965f31ca65/packages/react-native/jest/setup.js#L41
 *
 * In instruction-count mode it is replaced for every testing library, so render durations are instruction counts.
 */
function shouldPolyfillPerformanceNow(): boolean {
  return getTestingLibrary() === 'react-native' || isInstructionCountMode();
}

let originalPerformanceNow: () => number;

function polyfillPerformanceNow() {
  originalPerformanceNow = global.performance?.now;
  global.performance.now = () => getCurrentTime();
}

function restorePerformanceNow() {
  globalThis.performance.now = originalPerformanceNow;
}
