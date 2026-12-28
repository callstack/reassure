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

function shouldPolyfillPerformanceNow(): boolean {
  return getTestingLibrary() === 'react-native' || isInstructionCountMode();
}

// External fact: the React Native Jest preset replaces `performance.now()` with `Date.now()`:
// https://github.com/facebook/react-native/blob/3dfe22bd27429a43b4648c597b71f7965f31ca65/packages/react-native/jest/setup.js#L41
// React uses `performance.now()` in `Scheduler` to measure component render time:
// https://github.com/facebook/react/blob/45804af18d589fd2c181f3b020f07661c46b73ea/packages/scheduler/src/forks/Scheduler.js#L59
let originalPerformanceNow: () => number;

function polyfillPerformanceNow() {
  // oxlint-disable-next-line typescript/unbound-method -- restored later on the same object
  originalPerformanceNow = global.performance?.now;
  global.performance.now = () => getCurrentTime();
}

function restorePerformanceNow() {
  globalThis.performance.now = originalPerformanceNow;
}
