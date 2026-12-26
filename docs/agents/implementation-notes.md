# Implementation Notes

Reasons behind code that names alone cannot explain. Update them together with the code.

## Measurement

- **`performance.now()` polyfill** (`packages/measure/src/polyfills.ts`): the React Native Jest preset [replaces `performance.now()` with `Date.now()`](https://github.com/facebook/react-native/blob/3dfe22bd27429a43b4648c597b71f7965f31ca65/packages/react-native/jest/setup.js#L41). React [uses it in `Scheduler`](https://github.com/facebook/react/blob/45804af18d589fd2c181f3b020f07661c46b73ea/packages/scheduler/src/forks/Scheduler.js#L59) to measure render time, so Reassure restores the precise version during measurements.
- **Redundant render indexes** (`packages/measure/src/redundant-renders.tsx`): the element tree is not available until the initial render finishes. The first tree belongs to the last initial render, so `initialRenderCount - 1` renders have no tree.
- **Outliers** (`packages/measure/src/outlier-helpers.tsx`): an outlier has a modified Z-score above 10 standard deviations. The factor 1.4826 converts the median absolute deviation (MAD) to an estimate of the standard deviation.
- **Median** (`packages/measure/src/stats.ts`): it uses a typed array, because typed arrays sort by number without a comparator, which is much faster.
- **`mean` and `std`** are in `packages/measure/src/stats.ts` and `packages/compare/src/utils/stats.ts`. Keep both copies the same.

## Node.js flags

`packages/cli/src/utils/node.ts` sets the flags for the test runner:

- `--max-old-space-size=4096` makes garbage collection less frequent.
- `--expose-gc` lets Reassure run the garbage collector between runs.
- `--no-concurrent-sweeping` makes measurements more stable.
- `--max-opt=1` disables the optimizing compilers and keeps the baseline ones: Sparkplug (JS) and Liftoff (WASM).

Render count mode uses only the first flag.

## Reports

- The console report does not repeat errors and warnings, because they are logged when they happen.
- Test paths use the separator of the operating system, so they are normalized before a comparison.

## Setup

- `reassure init` creates a JavaScript Dangerfile when there is none, because it is potentially less problematic than a TypeScript one.
