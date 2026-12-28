# Methodology

## Assessing CI stability

During performance measurements we measure React component render times with microsecond precision using `React.Profiler`. This means
that the same code will run faster or slower depending on the machine. For this reason,
baseline & current measurements need to be run on the same machine. Optimally, they should be run one after another.

Moreover, in order to achieve meaningful results your CI agent needs to have stable performance. It does not matter
really if your agent is fast or slow as long as it is consistent in its performance. That's why during the performance
tests the agent should not be used for any other work that might impact measuring render times.

In order to help you assess your machine stability, you can use `reassure check-stability` command. It runs performance
measurements twice for the current code, so baseline and current measurements refer to the same code. In such case the
expected changes are 0% (no change). The degree of random performance changes will reflect the stability of your machine.
This command can be run both on CI and local machines.

Normally, the random changes should be below 5%. Results of 10% and more considered too high and mean that you should
work on tweaking your machine stability.

> **Note**: As a trick of last resort you can increase the `run` option, from the default value of 10 to 20, 50 or even 100, for all or some of your tests, based on the assumption that more test runs will even out measurement fluctuations. That will however make your tests run even longer.

You can refer to our example [GitHub workflow](https://github.com/callstack/reassure/blob/main/.github/workflows/stability.yml).

## Render count mode

If you only care about **render counts** (how many times a component renders in a scenario) and not about render durations, you can run Reassure in render count mode. It runs much faster and reports only count-related results:

```sh
reassure --mode render-count
reassure --baseline --mode render-count
```

The `--mode` option accepts `default` (the default) and `render-count`. It works the same way with `--baseline` and `--compare`. The mode is chosen only by the CLI, there is no `configure()` option for it, because the Node.js flags that depend on it must be set before Node.js starts.

### What changes in render count mode

- **Fewer runs**: `measureRenders` defaults to `3` runs and `0` warmup runs instead of `10` and `1`. Three runs still expose non-deterministic render counts (non-zero count standard deviation). Explicit values always win, in this order: per-test options, then `configure()` values, then the render count mode defaults, then the normal defaults.
- **No garbage collection**: `global.gc()` is not called after each run, and the "incorrect Node.js configuration" error is not logged when `global.gc` is missing.
- **Faster Node.js flags**: the CLI runs Jest with only `--max-old-space-size=4096`. `--expose-gc` is not needed because garbage collection is not run, and the flags that make durations stable but slow JavaScript down (`--max-opt=1` and `--no-concurrent-sweeping`) are left out.
- **Function measurements are skipped**: `measureFunction` and `measureAsyncFunction` do not run your function and write no entry, because their count is always `1`. Reassure logs a single warning about this. The functions still return a valid, empty results object, so your tests do not crash.
- **Render issue detection is unchanged**: initial updates and redundant updates are detected the same way as in the default mode.

Measurement entries still contain duration fields, but they are not meaningful in this mode and are not reported.

### Reports in render count mode

The CLI writes the mode into the header of the `.perf` file (`metadata.mode`), and `reassure compare` (and Danger) decides what to show from the files, so no extra flag is needed. The comparison uses count-only output when the current **or** the baseline file was measured in render count mode:

- The console and Markdown reports show a short "Render count mode" note, and hide the duration sections (Significant and Meaningless Changes To Duration) and the Stability section. Render count changes, render issues, added, removed and skipped scenarios are shown as usual.
- The JSON output keeps all existing keys and adds a top-level `mode` field (`"default"` or `"render-count"`, also present in the default mode). In render count mode `significant` and `meaningless` are empty arrays and `stability` is omitted.
- Files without `metadata.mode` (for example, created by an older version) are treated as `default`.

#### Mixed modes

When the baseline and current files were measured in different modes, e.g. when you turn the mode on in one pull request, the comparison still works because render counts are valid on both sides. The report is count-only and a warning notes that the modes differ. Scenarios measured with `measureFunction` or `measureAsyncFunction` are left out of the added and removed scenarios, because render count mode does not measure them and they would all show up as added or removed.

### Running Jest directly in render count mode

If you run Jest yourself instead of using the `reassure` CLI, you can set the `REASSURE_MODE=render-count` environment variable (and your own Node.js flags). Without the CLI no mode is written to the `.perf` file header, so the comparison uses the normal, duration-based output. Unknown values of `REASSURE_MODE` fall back to `default` with a warning.

## Instruction count mode (experimental)

:::warning
This mode is experimental. Its options, thresholds and output can change in any release.
:::

Durations change with CPU load, thermal state and the CI machine, so small regressions are hidden by noise. In instruction count mode Reassure measures the **number of CPU instructions** the JavaScript thread runs instead of time. The same code runs almost the same number of instructions on every run and on every machine of the same architecture, so the results are much steadier than durations:

```sh
reassure --baseline --mode instruction-count
reassure --mode instruction-count
```

`measureRenders`, `measureFunction` and `measureAsyncFunction` all work in this mode. Results are reported in millions of instructions (`M instr`) instead of milliseconds.

### Requirements

Install the optional package that reads the hardware instruction counter of the CPU. Use the same version as `reassure`:

```sh
npm install -D @callstack/reassure-instruction-counter
```

It has prebuilt binaries for macOS (Apple silicon) and Linux (Arm and x64), so you do not need a compiler.

- **Linux**: uses `perf_event_open`. `/proc/sys/kernel/perf_event_paranoid` must be `2` or lower. Ubuntu, also on GitHub runners, uses a higher value by default. To change it until the next restart, run `sudo sysctl -w kernel.perf_event_paranoid=2`. Containers and CI runners need access to the hardware counters. Some virtual machines hide them, and then the counters read `0`.
- **macOS**: uses `thread_selfcounts`. No setup is needed.
- **Windows**: not supported. Use the default mode.

On GitHub Actions, use the `ubuntu-24.04-arm` runner, because the x64 runners have no hardware counter. Allow access to the counter before you run Reassure:

```yaml
runs-on: ubuntu-24.04-arm
steps:
  - run: sudo sysctl -w kernel.perf_event_paranoid=2
```

Use Linux on Arm to block pull requests. In our tests with the same code, renders differed by up to 1.7% on GitHub Arm runners, below the 2% threshold, but by up to 3.3% on a MacBook. Use a Mac for local checks only.

Before running the tests, the CLI checks that the counter works by counting a small loop. When it does not (the package is not installed, the platform is not supported, access is denied, or the counter reads `0`), the CLI stops with an error that explains the cause, instead of writing results that are not meaningful.

### What this mode does not measure

An instruction count shows how much work the code does, not how long it takes. Use it to find changes that add work, such as extra renders or repeated calculations, and use the default mode to see the effect on time. A count does not show:

- **Slow instructions**: a division or a read from main memory takes much longer than an addition, but each one counts as one instruction. A change to fewer but slower instructions looks like an improvement.
- **Waiting time**, such as I/O and timers.
- **Effects of the optimizing compilers**, because this mode turns them off.

### What changes in instruction count mode

- **Instruction clock**: the start and end of each run read the instructions retired by the JavaScript thread, so work on other threads (for example, the garbage collector) is not counted.
- **Steady Node.js flags**: the CLI runs Jest with flags that remove the sources of variation inside V8: no optimizing compilers (`--no-opt --no-maglev --no-sparkplug`), a single thread (`--single-threaded`), fixed random and hash seeds, no incremental marking, and a fixed young generation size (`--min-semi-space-size=128 --max-semi-space-size=128`). JavaScript runs slower than in the default mode, about 2x for the same number of runs, but all code runs in the interpreter the same way every time. WebAssembly still works.
- **Minor garbage collection before each run**: `measureFunction` and `measureAsyncFunction` run a minor garbage collection (`gc({ type: 'minor' })`) after `beforeEach` and before the run starts, so every run starts with an empty young generation. A full collection is not used, because it also throws away compiled bytecode and makes the next run much slower.
- **Fewer runs**: the default is `5` runs instead of `10`, with `1` warmup run. The runs differ so little that more of them do not make the result much steadier, and the total time is then close to the default mode.
- **Outliers are kept**: `removeOutliers` defaults to `false`, because instruction counts have no large random outliers. A changed count is a real change. You can still set it per test or with `configure()`.

### Test data must be the same on every run

Instruction counts are steady only when every run does the same work. A test that builds its data from random values (for example with `@ngneat/falso` or `@faker-js/faker` without a seed) or from the current date gets different data in the baseline and the current run. Its runs are steady inside one measurement, but the two measurements differ, and the change is reported as significant even though the code did not change.

Seed your random data generator in the test file or in a Jest setup file (for example `seed('reassure')` from `@ngneat/falso`, or `faker.seed(1)`), and use fixed dates instead of `new Date()`.

### Reports in instruction count mode

- **Lowest run**: changes are calculated from the lowest run instead of the mean. Extra work in a run, such as garbage collection or a timer, only adds instructions, so the lowest run is the cleanest measurement. A real slowdown raises every run, including the lowest.
- **Fixed thresholds**: a change is significant when the lowest run changes by at least **2%** for renders, or **5%** for functions, and by at least **0.1M instructions**. The statistical test used for durations is not used, because the spread of the runs is too small for it to be meaningful.
- **Node.js version**: the report has a warning when the baseline and current runs used different Node.js versions, because that can change instruction counts.
- **Two decimals**: percent changes are shown with two decimals (e.g. `-0.48%`), because changes below 1% are real in this mode.

When the baseline and current files were measured in different modes, or with different counters (for example, one on Linux and one on macOS) or CPU architectures, only render counts are compared, as described in [Mixed modes](#mixed-modes).

### Running Jest directly

If you run Jest yourself, set `REASSURE_MODE=instruction-count` and pass the same Node.js flags as the CLI (see `INSTRUCTION_COUNT_NODE_FLAGS` in `@callstack/reassure-cli`). Without the CLI the counter is not checked before the tests run.

## Analyzing results

<p align="center">
<img src="https://github.com/callstack/reassure/raw/main/packages/reassure/docs/report-markdown.png" width="920px" alt="Markdown report" />
</p>

### Results categorization

Looking at the example you can notice that test scenarios can be assigned to certain categories:

- **Significant Changes To Duration** shows test scenario where the performance change is statistically significant and **should** be looked into as it marks a potential performance loss/improvement
- **Meaningless Changes To Duration** shows test scenarios where the performance change is not statistically significant
- **Changes To Count** shows test scenarios where the render or execution count did change
- **Added Scenarios** shows test scenarios which do not exist in the baseline measurements
- **Removed Scenarios** shows test scenarios which do not exist in the current measurements
- **Skipped Scenarios** shows baseline test scenarios whose test file still exists but recorded no measurements in the current run, e.g. when you pass Jest a subset of test files or skip every test in a file. The baseline run stability leaves these scenarios out

### Render issues (experimental)

:::note

This feature is experimental, and its behavior might change without increasing the major version of the package.

:::

Reassure analyses your components' render patterns during the initial test run (usually the warm-up run) to spot signs of potential issues.

Currently, it's able to inform you about the following types of issues:

- **Initial updates** informs about the number of updates (= re-renders) that happened immediately (synchronously) after the mount (= initial render). This is most likely caused by `useEffect` hook triggering immediate re-renders using set state. In the optimal case, the initial render should not cause immediate re-renders by itself. Next, renders should be caused by some external source: user action, system event, API call response, timers, etc.

- **Redundant updates** inform about renders that resulted in the same host element tree as the previous render. After each update, this check inspects the host element structure and compares it to the previous structure. If they are the same, the subsequent render could be avoided as it resulted in no visible change to the user.
  - This feature is available only on React Native at this time
  - The host element tree comparison ignores references to event handlers. This means that differences in function props (e.g. event handlers) are ignored and only non-function props (e.g. strings, numbers, objects, arrays, etc.) are considered
  - The report includes the indices of redundant renders for easier diagnose, 0th render is the mount (initial render), renders 1 and later are updates (re-renders)
