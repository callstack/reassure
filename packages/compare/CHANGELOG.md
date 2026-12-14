# @callstack/reassure-compare

## 1.7.0

### Minor Changes

- 77a8573: feat: add render count mode for faster runs that check only render counts. `reassure --mode render-count` runs each scenario 3 times with no warmup runs (unless `runs` or `warmupRuns` are set explicitly), skips forced GC and keeps the optimizing JIT on. `reassure-measure` reads the mode from `REASSURE_MODE`; in this mode `measureFunction` and `measureAsyncFunction` skip the function, log one warning and write no measurement. `reassure-compare` records the mode in results metadata and, when either run used render count mode, reports only render count changes, without durations or run stability, and warns if the baseline and current modes differ.
- f01bff7: feat: require Node.js 22.12.0 or higher. Node.js 18 and 20 are end-of-life. Projects on older Node.js versions should stay on Reassure 1.6.0. From now on, a minor release may drop support for Node.js versions that reached end-of-life.
- b6e7832: feat: report scenarios from test files the current run didn't measure as skipped instead of removed. `reassure-measure` records each scenario's test file (`testPath`). `reassure-compare` lists a baseline scenario under "Skipped" when its test file still exists but recorded no entries in the current run, and leaves skipped scenarios out of the baseline run stability.

### Patch Changes

- 4705c92: fix: report duplicated test names right away and say which tests they are (#567). `reassure` and `reassure --baseline` now fail as soon as their results file is invalid (the same test name more than once, a malformed line, or an entry missing required fields), instead of on the next compare. The error lists each duplicated name with its test files and common causes. `reassure-compare` shows the same readable error, and exports `validateResultsFile` and `DuplicatedNamesError`.
- Updated dependencies [f01bff7]
  - @callstack/reassure-logger@1.7.0

## 1.7.0-rc.0

### Minor Changes

- 77a8573: feat: add render count mode for faster runs that check only render counts. `reassure --mode render-count` runs each scenario 3 times with no warmup runs (unless `runs` or `warmupRuns` are set explicitly), skips forced GC and keeps the optimizing JIT on. `reassure-measure` reads the mode from `REASSURE_MODE`; in this mode `measureFunction` and `measureAsyncFunction` skip the function, log one warning and write no measurement. `reassure-compare` records the mode in results metadata and, when either run used render count mode, reports only render count changes, without durations or run stability, and warns if the baseline and current modes differ.
- b6e7832: feat: report scenarios from test files the current run didn't measure as skipped instead of removed. `reassure-measure` records each scenario's test file (`testPath`). `reassure-compare` lists a baseline scenario under "Skipped" when its test file still exists but recorded no entries in the current run, and leaves skipped scenarios out of the baseline run stability.

### Patch Changes

- 4705c92: fix: report duplicated test names right away and say which tests they are (#567). `reassure` and `reassure --baseline` now fail as soon as their results file is invalid (the same test name more than once, a malformed line, or an entry missing required fields), instead of on the next compare. The error lists each duplicated name with its test files and common causes. `reassure-compare` shows the same readable error, and exports `validateResultsFile` and `DuplicatedNamesError`.
  - @callstack/reassure-logger@1.7.0-rc.0

## 1.6.1

### Patch Changes

- 72e7beb: chore: bump minor and patch dependencies (yargs, zod, pretty-format)
  - @callstack/reassure-logger@1.6.1

## 1.6.0

### Minor Changes

- 75c1fcb: feat: calculate stability measures for test runs

### Patch Changes

- 5c8258f: chore: switch to oxfmt
  - @callstack/reassure-logger@1.6.0

## 1.5.1

## 1.5.0

### Minor Changes

- d14732b: update deps

### Patch Changes

- 86343e4: update eslint to v10
- 7f6c9d4: chore: Jest 30 support
- 41b6e24: chore: upgrade deps
- Updated dependencies [41b6e24]
- Updated dependencies [d14732b]
  - @callstack/reassure-logger@1.5.0

## 1.4.0

### Patch Changes

- 0870117: chore: upgrade deps
- 7ad16cb: chore: tweak markdown report
- b34459f: enable outlier detection by default
- Updated dependencies [0870117]
  - @callstack/reassure-logger@1.4.0

## 1.4.0-next.0

### Patch Changes

- 0870117: chore: upgrade deps
- 7ad16cb: chore: tweak markdown report
- Updated dependencies [0870117]
  - @callstack/reassure-logger@1.4.0-next.0

## 1.3.3

### Patch Changes

- cbeca72: fix: markdown escaping in GH perf report
  - @callstack/reassure-logger@1.3.3

## 1.3.2

### Patch Changes

- fix: fractional render count formatting in markdown/console
  - @callstack/reassure-logger@1.3.2

## 1.3.1

### Patch Changes

- @callstack/reassure-logger@1.3.1

## 1.3.0

### Patch Changes

- @callstack/reassure-logger@1.3.0

## 1.2.1

### Patch Changes

- 75dc782: chore: update deps
  - @callstack/reassure-logger@1.2.1

## 1.2.0

### Patch Changes

- Updated dependencies [ce30981]
  - @callstack/reassure-logger@1.2.0

## 1.1.0

### Minor Changes

- d1d3617: Expose "Warmup Runs" and "Render Issues" in markdown report

### Patch Changes

- 0adb9cc: chore: update deps
- Updated dependencies [0adb9cc]
  - @callstack/reassure-logger@1.1.0

## 1.0.0

### Minor Changes

- ebcf9d6: Detect render issues (initial render updates, redundant renders)
- ebcf9d6: chore: migrate to Yarn Berry (4.x)
- ebcf9d6: chore: fix version deps

## 0.11.0

### Patch Changes

- b455bd4: refactor: simplify `reassure-logger` package exports
- bb2046a: Replace unmaintained `markdown-builder` library with internal helper functions.
- Updated dependencies [b455bd4]
  - @callstack/reassure-logger@0.11.0

## 0.6.0

### Minor Changes

- feat: `measureFunction` API to measure regular JS functions execution time

### Patch Changes

- Updated dependencies [99afdf98]
  - @callstack/reassure-logger@0.3.2

## 0.5.1

### Patch Changes

- Updated dependencies [2e127815]
  - @callstack/reassure-logger@0.3.1

## 0.5.0

### Minor Changes

- f8aa25fe: feat: capture date and time of measurements

## 0.4.1

### Patch Changes

- Updated dependencies [235f37d4]
  - @callstack/reassure-logger@0.3.0

## 0.4.0

### Minor Changes

- 35af62a4: Custom logger implementation with verbose and silent modes.

### Patch Changes

- Updated dependencies [35af62a4]
  - @callstack/reassure-logger@0.2.0

## 0.3.0

### Minor Changes

- 3a180f2: Validate format of performance results files when loading for comparison

## 0.2.0

### Minor Changes

- b4250e3c: Include codebase metadata (branch, commit hash) in the performance report and measurement file

### Patch Changes

- 5a1c3472: Changes for dependencies cleanup after monorepo migration

## 0.1.1

### Patch Changes

- 4d0cca6a: Updated console output format
- ca56a6d1: Move internal packages under @reassure scope to @callstack scope for simpler maintenance

## 0.1.0

### Minor Changes

- d6bfef03: Add note about ignoring .reassure folder

## 0.0.3

### Patch Changes

- 27f45e83: Fix typescript setup for publishing with bob

## 0.0.2

### Patch Changes

- 2f8f8c06: setup changesets
