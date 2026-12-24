# @callstack/reassure-cli

## 1.7.0

### Minor Changes

- 77a8573: feat: add render count mode for faster runs that check only render counts. `reassure --mode render-count` runs each scenario 3 times with no warmup runs (unless `runs` or `warmupRuns` are set explicitly), skips forced GC and keeps the optimizing JIT on. `reassure-measure` reads the mode from `REASSURE_MODE`; in this mode `measureFunction` and `measureAsyncFunction` skip the function, log one warning and write no measurement. `reassure-compare` records the mode in results metadata and, when either run used render count mode, reports only render count changes, without durations or run stability, and warns if the baseline and current modes differ.
- f01bff7: feat: require Node.js 22.12.0 or higher. Node.js 18 and 20 are end-of-life. Projects on older Node.js versions should stay on Reassure 1.6.0. From now on, a minor release may drop support for Node.js versions that reached end-of-life.

### Patch Changes

- 4705c92: fix: report duplicated test names right away and say which tests they are (#567). `reassure` and `reassure --baseline` now fail as soon as their results file is invalid (the same test name more than once, a malformed line, or an entry missing required fields), instead of on the next compare. The error lists each duplicated name with its test files and common causes. `reassure-compare` shows the same readable error, and exports `validateResultsFile` and `DuplicatedNamesError`.
- 29855d7: fix: stop `reassure` from writing current measurements to `baseline.perf` when a build-time plugin inlines environment variables and Jest reuses a cached transform (#567). `reassure-measure` now reads `REASSURE_OUTPUT_FILE` each time it writes a record. `reassure-cli` fails with an explanation if a run writes to the other results file.
- 143b6f2: fix: run the test runner without a shell. This removes the Node.js `DEP0190` warning, and test runner paths, `--testMatch`/`--testRegex` patterns and args after `--` are passed through intact, even with spaces, quotes or shell syntax. `TEST_RUNNER_ARGS` is split on whitespace, and single or double quotes group an argument with spaces. Backslash escapes and shell variables are not interpreted.
- Updated dependencies [4705c92]
- Updated dependencies [77a8573]
- Updated dependencies [f01bff7]
- Updated dependencies [b6e7832]
  - @callstack/reassure-compare@1.7.0
  - @callstack/reassure-logger@1.7.0

## 1.7.0-rc.0

### Minor Changes

- 77a8573: feat: add render count mode for faster runs that check only render counts. `reassure --mode render-count` runs each scenario 3 times with no warmup runs (unless `runs` or `warmupRuns` are set explicitly), skips forced GC and keeps the optimizing JIT on. `reassure-measure` reads the mode from `REASSURE_MODE`; in this mode `measureFunction` and `measureAsyncFunction` skip the function, log one warning and write no measurement. `reassure-compare` records the mode in results metadata and, when either run used render count mode, reports only render count changes, without durations or run stability, and warns if the baseline and current modes differ.

### Patch Changes

- 4705c92: fix: report duplicated test names right away and say which tests they are (#567). `reassure` and `reassure --baseline` now fail as soon as their results file is invalid (the same test name more than once, a malformed line, or an entry missing required fields), instead of on the next compare. The error lists each duplicated name with its test files and common causes. `reassure-compare` shows the same readable error, and exports `validateResultsFile` and `DuplicatedNamesError`.
- 29855d7: fix: stop `reassure` from writing current measurements to `baseline.perf` when a build-time plugin inlines environment variables and Jest reuses a cached transform (#567). `reassure-measure` now reads `REASSURE_OUTPUT_FILE` each time it writes a record. `reassure-cli` fails with an explanation if a run writes to the other results file.
- 143b6f2: fix: run the test runner without a shell. This removes the Node.js `DEP0190` warning, and test runner paths, `--testMatch`/`--testRegex` patterns and args after `--` are passed through intact, even with spaces, quotes or shell syntax. `TEST_RUNNER_ARGS` is split on whitespace, and single or double quotes group an argument with spaces. Backslash escapes and shell variables are not interpreted.
- Updated dependencies [4705c92]
- Updated dependencies [77a8573]
- Updated dependencies [b6e7832]
  - @callstack/reassure-compare@1.7.0-rc.0
  - @callstack/reassure-logger@1.7.0-rc.0

## 1.6.1

### Patch Changes

- 72e7beb: chore: bump minor and patch dependencies (yargs, zod, pretty-format)
- 509b83f: chore: bump simple-git to v4 to fix security advisories
- Updated dependencies [72e7beb]
  - @callstack/reassure-compare@1.6.1
  - @callstack/reassure-logger@1.6.1

## 1.6.0

### Patch Changes

- 5c8258f: chore: switch to oxfmt
- Updated dependencies [75c1fcb]
- Updated dependencies [5c8258f]
  - @callstack/reassure-compare@1.6.0
  - @callstack/reassure-logger@1.6.0

## 1.5.1

## 1.5.0

### Minor Changes

- d14732b: update deps

### Patch Changes

- 7f6c9d4: chore: Jest 30 support
- 7999170: bump simple-git
- 41b6e24: chore: upgrade deps
- Updated dependencies [86343e4]
- Updated dependencies [7f6c9d4]
- Updated dependencies [41b6e24]
- Updated dependencies [d14732b]
  - @callstack/reassure-compare@1.5.0
  - @callstack/reassure-logger@1.5.0

## 1.4.0

### Patch Changes

- 0870117: chore: upgrade deps
- Updated dependencies [0870117]
- Updated dependencies [7ad16cb]
- Updated dependencies [b34459f]
  - @callstack/reassure-compare@1.4.0
  - @callstack/reassure-logger@1.4.0

## 1.4.0-next.0

### Patch Changes

- 0870117: chore: upgrade deps
- Updated dependencies [0870117]
- Updated dependencies [7ad16cb]
  - @callstack/reassure-compare@1.4.0-next.0
  - @callstack/reassure-logger@1.4.0-next.0

## 1.3.3

### Patch Changes

- Updated dependencies [cbeca72]
  - @callstack/reassure-compare@1.3.3
  - @callstack/reassure-logger@1.3.3

## 1.3.2

### Patch Changes

- Updated dependencies
  - @callstack/reassure-compare@1.3.2
  - @callstack/reassure-logger@1.3.2

## 1.3.1

### Patch Changes

- aa608ae: fix: support test runner paths with spaces
  - @callstack/reassure-compare@1.3.1
  - @callstack/reassure-logger@1.3.1

## 1.3.0

### Patch Changes

- @callstack/reassure-compare@1.3.0
- @callstack/reassure-logger@1.3.0

## 1.2.1

### Patch Changes

- e1ffeb2: fix: TEST_RUNNER_ARGS env variable support
- 75dc782: chore: update deps
- Updated dependencies [75dc782]
  - @callstack/reassure-compare@1.2.1
  - @callstack/reassure-logger@1.2.1

## 1.2.0

### Minor Changes

- cd71fa7: Extent default testMatch: `**/__perf__/*.(js|ts)` and `*/*.perf.(js|ts)`
- ce30981: --textRegex CLI option
- 018cd40: Passthrough args after -- to Jest

### Patch Changes

- Updated dependencies [ce30981]
  - @callstack/reassure-logger@1.2.0
  - @callstack/reassure-compare@1.2.0

## 1.1.0

### Patch Changes

- 0adb9cc: chore: update deps
- Updated dependencies [0adb9cc]
- Updated dependencies [d1d3617]
  - @callstack/reassure-compare@1.1.0
  - @callstack/reassure-logger@1.1.0

## 1.0.0

### Minor Changes

- ebcf9d6: `reassure` enables WASM support by default and runs using v8 baseline compilers: sparkplug and liftoff (WASM)
- ebcf9d6: Detect render issues (initial render updates, redundant renders)
- ebcf9d6: chore: migrate to Yarn Berry (4.x)
- ebcf9d6: chore: fix version deps

## 0.11.0

### Patch Changes

- b455bd4: refactor: simplify `reassure-logger` package exports
- Updated dependencies [b455bd4]
- Updated dependencies [bb2046a]
  - @callstack/reassure-logger@0.11.0
  - @callstack/reassure-compare@0.11.0

## 0.10.2

### Patch Changes

- 8ca46a44: feat: Experimental options to enable WebAssembly (--enable-wasm)

## 0.10.0

### Minor Changes

- baf90de1: (BREAKING) feat: `wrapper` option for `measurePerformance`/`measureRender` function now accepts a React component instead of wrapper function.
- feat: `measureFunction` API to measure regular JS functions execution time

### Patch Changes

- Updated dependencies
- Updated dependencies [99afdf98]
  - @callstack/reassure-compare@0.6.0
  - @callstack/reassure-logger@0.3.2

## 0.9.1

### Patch Changes

- Updated dependencies [2e127815]
  - @callstack/reassure-logger@0.3.1
  - @callstack/reassure-compare@0.5.1

## 0.9.0

### Minor Changes

- f8aa25fe: feat: capture date and time of measurements

### Patch Changes

- fa59394e: fix: exclude wrapper component from render measurements
- c2dffec0: fix: support running perf tests when user has `jest-expo` installed
- Updated dependencies [f8aa25fe]
  - @callstack/reassure-compare@0.5.0

## 0.8.0

### Minor Changes

- 235f37d4: init CLI command

### Patch Changes

- Updated dependencies [235f37d4]
  - @callstack/reassure-logger@0.3.0
  - @callstack/reassure-compare@0.4.1

## 0.7.0

### Minor Changes

- 35af62a4: Custom logger implementation with verbose and silent modes.
- a046afde: Add support for passing a custom `--testMatch` option to Jest

### Patch Changes

- Updated dependencies [35af62a4]
  - @callstack/reassure-compare@0.4.0
  - @callstack/reassure-logger@0.2.0

## 0.6.1

### Patch Changes

- ff5e2ff: fix: handling of TEST_RUNNER_PATH env variable

## 0.6.0

### Minor Changes

- 7691e28: feat: windows support
- 3a180f2: Validate format of performance results files when loading for comparison

### Patch Changes

- 7cbd1d3: Fix random race condition for `reassure check-stability` command
- Updated dependencies [3a180f2]
  - @callstack/reassure-compare@0.3.0

## 0.5.0

### Minor Changes

- b4250e3c: Include codebase metadata (branch, commit hash) in the performance report and measurement file
- 067f66d3: Automatically get branch and commit hash CLI options from Git if not passed

### Patch Changes

- 5a1c3472: Changes for dependencies cleanup after monorepo migration
- Updated dependencies [b4250e3c]
- Updated dependencies [5a1c3472]
  - @callstack/reassure-compare@0.2.0

## 0.4.0

### Minor Changes

- d9b30f57: Fail reassure if jest exits with an error

## 0.3.0

### Minor Changes

- 4d0cca6a: Merge (remove) `ressure compare` with `reassure measure`. Performance comparison will be generated automatically when baseline file already exists when running `measure`. You can disable that output by specifying `--no-compare` option for `measure` command.

  Also set `reassure` default command as alias to `reassure measure`, so now you can run `reassure` instead of `reassure measure`.

### Patch Changes

- ca56a6d1: Move internal packages under @reassure scope to @callstack scope for simpler maintenance
- Updated dependencies [4d0cca6a]
- Updated dependencies [ca56a6d1]
  - @callstack/reassure-compare@0.1.1

## 0.2.0

### Minor Changes

- 472c7735: Add `TEST_RUNNER_PATH` and `TEST_RUNNER_ARGS` env variables to configure test runner

## 0.1.0

### Minor Changes

- d6bfef03: Add note about ignoring .reassure folder

### Patch Changes

- Updated dependencies [d6bfef03]
  - @callstack/reassure-compare@0.1.0

## 0.0.4

### Patch Changes

- 27f45e83: Fix typescript setup for publishing with bob
- Updated dependencies [27f45e83]
  - @callstack/reassure-compare@0.0.3

## 0.0.3

### Patch Changes

- 91959c68: Fix index export

## 0.0.2

### Patch Changes

- 2f8f8c06: setup changesets
- Updated dependencies [2f8f8c06]
  - @callstack/reassure-compare@0.0.2
