import { performance as perf } from 'node:perf_hooks';
import { getTestingLibrary } from './testing-library';

export function applyRenderPolyfills() {
  const testingLibrary = getTestingLibrary();
  if (testingLibrary === 'react-native') {
    replacePerformanceNowMockedByReactNative();
  }
}

export function revertRenderPolyfills() {
  const testingLibrary = getTestingLibrary();
  if (testingLibrary === 'react-native') {
    restorePerformanceNow();
  }
}

let originalPerformanceNow: () => number;

function replacePerformanceNowMockedByReactNative() {
  // oxlint-disable-next-line typescript/unbound-method -- restored later on the same object
  originalPerformanceNow = global.performance?.now;
  global.performance.now = () => perf.now();
}

function restorePerformanceNow() {
  globalThis.performance.now = originalPerformanceNow;
}
