# API

## Measurements

### `measureRenders()` function {#measure-renders}

:::info

Prior to version 1.0, this function has been named `measurePerformance`.

:::

Custom wrapper for the RNTL/RTL's `render` function responsible for rendering the passed screen inside a `React.Profiler` component,
measuring its performance and writing results to the output file. You can use optional `options` object allows customizing aspects
of the testing.

During render measurements, Reassure disables React owner-stack collection to reduce React test overhead and improve measurement stability.
Set `RTC_SKIP_DISABLE_OWNER_STACKS` to any truthy value to skip this behavior and leave owner stacks enabled.

```ts
async function measureRenders(
  ui: React.ReactElement,
  options?: MeasureRendersOptions,
): Promise<MeasureResults> {
```

#### Example {#measure-renders-example}

```ts
// sample.perf-test.tsx
import { measureRenders } from 'reassure';
import { screen, fireEvent } from '@testing-library/react-native';
import { ComponentUnderTest } from './ComponentUnderTest';

test('Test with scenario', async () => {
  const scenario = async () => {
    fireEvent.press(screen.getByText('Go'));
    await screen.findByText('Done');
  };

  await measureRenders(<ComponentUnderTest />, { scenario });
});
```

### `MeasureRendersOptions` type {#measure-renders-options}

```ts
interface MeasureRendersOptions {
  runs?: number;
  warmupRuns?: number;
  removeOutliers?: boolean;
  wrapper?: React.ComponentType<{ children: ReactElement }>;
  scenario?: (view?: RenderResult) => Promise<any>;
  writeFile?: boolean;
  beforeEach?: () => Promise<void> | void;
  afterEach?: () => Promise<void> | void;
}
```

- **`runs`**: number of runs per series for the particular test
- **`warmupRuns`**: number of additional warmup runs that will be done and discarded before the actual runs (default: 1)
- **`removeOutliers`**: should remove statistical outlier results (default: `true`)
- **`wrapper`**: React component, such as a `Provider`, which the `ui` will be wrapped with. Note: the render duration of the `wrapper` itself is excluded from the results, only the wrapped component is measured.
- **`scenario`**: a custom async function, which defines user interaction within the ui by utilized RNTL functions
- **`writeFile`**: should write output to file (default `true`)
- **`beforeEach`**: function to execute before each test run.
- **`afterEach`**: function to execute after each test run.

### `measureFunction` function {#measure-function}

:::note

In [render count mode](./methodology.md#render-count-mode) (`reassure --mode render-count`) `measureFunction` and `measureAsyncFunction` do not run your function and write no measurement. They log one warning and return empty results.

:::

Allows you to wrap any synchronous function, measure its performance and write results to the output file. You can use optional `options` to customize aspects of the testing.

```ts
async function measureFunction(
  fn: () => void,
  options?: MeasureFunctionOptions,
): Promise<MeasureResults> {
```

#### Example {#measure-function-example}

```ts
// sample.perf-test.tsx
import { measureFunction } from 'reassure';
import { fib } from './fib';

test('fib 30', async () => {
  await measureFunction(() => fib(30));
});
```

### `MeasureFunctionOptions` type {#measure-function-options}

```ts
interface MeasureFunctionOptions {
  runs?: number;
  warmupRuns?: number;
  removeOutliers?: boolean;
  writeFile?: boolean;
  beforeEach?: () => Promise<void> | void;
  afterEach?: () => Promise<void> | void;
}
```

- **`runs`**: number of runs per series for the particular test
- **`warmupRuns`**: number of additional warmup runs that will be done and discarded before the actual runs
- **`removeOutliers`**: should remove statistical outlier results (default: `true`)
- **`writeFile`**: should write output to file (default `true`)
- **`beforeEach`**: function to execute before each test run.
- **`afterEach`**: function to execute after each test run.

### `measureAsyncFunction` function {#measure-async-function}

Allows you to wrap any asynchronous function, measure its performance and write results to the output file. You can use optional `options` to customize aspects of the testing.

:::info

Measuring performance of asynchronous functions can be tricky. These functions often depend on external conditions like I/O operations, network requests, or storage access, which introduce unpredictable timing variations in your measurements. For stable and meaningful performance metrics, **always ensure all external calls are properly mocked in your test environment to avoid polluting your performance measurements with uncontrollable factors.**

:::

```ts
async function measureAsyncFunction(
  fn: () => Promise<unknown>,
  options?: MeasureAsyncFunctionOptions,
): Promise<MeasureResults> {
```

#### Example {#measure-async-function-example}

```ts
// sample.perf-test.tsx
import { measureAsyncFunction } from 'reassure';
import { fib } from './fib';

test('fib 30', async () => {
  await measureAsyncFunction(async () => {
    return Promise.resolve().then(() => fib(30));
  });
});
```

### `MeasureAsyncFunctionOptions` type {#measure-async-function-options}

```ts
interface MeasureAsyncFunctionOptions {
  runs?: number;
  warmupRuns?: number;
  removeOutliers?: boolean;
  writeFile?: boolean;
  beforeEach?: () => Promise<void> | void;
  afterEach?: () => Promise<void> | void;
}
```

- **`runs`**: number of runs per series for the particular test
- **`warmupRuns`**: number of additional warmup runs that will be done and discarded before the actual runs
- **`removeOutliers`**: should remove statistical outlier results (default: `true`)
- **`writeFile`**: (default `true`) should write output to file
- **`beforeEach`**: function to execute before each test run.
- **`afterEach`**: function to execute after each test run.

## Configuration

### Default configuration

The default config which will be used by the measuring script. This configuration object can be overridden with the use
of the `configure` function.

```ts
type Config = {
  runs?: number;
  warmupRuns?: number;
  outputFile?: string;
  verbose?: boolean;
  testingLibrary?:
    | 'react-native'
    | 'react'
    | {
        render: (component: React.ReactElement<any>) => any | Promise<any>;
        cleanup: () => void | Promise<void>;
      };
};
```

```ts
const defaultConfig: Config = {
  runs: 10,
  warmupRuns: 1,
  outputFile: undefined, // Resolved when writing: file chosen by the Reassure CLI, or 'current.perf' in REASSURE_OUTPUT_DIR
  verbose: false,
  testingLibrary: undefined, // Will try auto-detect first RNTL, then RTL
};
```

- **`runs`**: number of repeated runs in a series per test (allows for higher accuracy by aggregating more data). Should be handled with care. In [render count mode](./methodology.md#render-count-mode) the default is `3`.
- **`warmupRuns`**: number of additional warmup runs that will be done and discarded before the actual runs. In [render count mode](./methodology.md#render-count-mode) the default is `0`.
- **`outputFile`**: name of the file the records will be saved to. When not set, Reassure uses the file chosen by the Reassure CLI (`baseline.perf` or `current.perf`), read when each record is written, or `current.perf` in `REASSURE_OUTPUT_DIR` (`.reassure` by default) outside the CLI. Setting it redirects records away from the files that the CLI compares. See [Output location](#output-location).
- **`verbose`**: make Reassure log more, e.g. for debugging purposes
- **`testingLibrary`**: where to look for `render` and `cleanup` functions, supported values `'react-native'`, `'react'` or object providing custom `render` and `cleanup` functions

### `configure` function

```ts
function configure(customConfig: Partial<Config>): void;
```

You can use the `configure` function to override the default config parameters.

#### Example {#configure-example}

```ts
import { configure } from 'reassure';

configure({
  testingLibrary: 'react', // force using React Testing Library internally by Reassure to render and cleanup
  runs: 7, // by default repeat performance tests 7 times
});
```

### `resetToDefaults` function {#reset-to-defaults}

```ts
resetToDefaults(): void
```

Reset current config to the original `defaultConfig` object. You can call `resetToDefaults()` anywhere in your performance test file.

### Environmental variables

The `reassure` CLI can be parametrized using available environmental variables:

- `REASSURE_OUTPUT_DIR`: directory for baseline, current, JSON, and Markdown result files. Defaults to `.reassure`. Set a different directory per package when running Reassure in a monorepo. See [Output location](#output-location)
- `TEST_RUNNER_PATH`: an alternative path for your test runner. Defaults to `'node_modules/.bin/jest'` or on Windows `'node_modules/jest/bin/jest'`
- `TEST_RUNNER_ARGS`: a set of arguments fed to the runner, separated by whitespace. Defaults to `'--runInBand --testMatch **/__perf__/**/*.[jt]s?(x) **/*.(perf|perf-test).[jt]s?(x)'`. The value is not run through a shell: use single or double quotes to wrap an argument containing spaces, other shell syntax (escapes, variables, globs) is not interpreted
- `REASSURE_MODE`: measurement mode, `default` or `render-count`. The CLI always sets it from the `--mode` option. Set it yourself only when you run Jest without the CLI. See [Render count mode](./methodology.md#render-count-mode)
- `RTC_SKIP_DISABLE_OWNER_STACKS`: set to any truthy value to skip disabling React owner-stack collection during render measurements

Example:

```sh
TEST_RUNNER_PATH=myOwnPath/jest/bin yarn reassure

# Keep results for this package separate in a monorepo
REASSURE_OUTPUT_DIR=packages/app-a/.reassure yarn reassure
```

#### Output location {#output-location}

`REASSURE_OUTPUT_DIR` sets the directory for all four result files: `baseline.perf`, `current.perf`, `output.json`, and `output.md`. A relative path is resolved from the directory where you run Reassure. Use the same value for the baseline and current runs.

Each measurement record is written to the first of these that is set:

1. `outputFile` passed to `configure()`
2. `REASSURE_OUTPUT_FILE`, which the CLI always sets to `baseline.perf` or `current.perf` in the output directory, replacing any value you set
3. `current.perf` in `REASSURE_OUTPUT_DIR`
4. `.reassure/current.perf`

`configure({ outputFile })` therefore redirects records even when `REASSURE_OUTPUT_DIR` is set. The CLI still reads the baseline and current files from the output directory, so the redirected records are missing from the comparison. To keep packages separate, set `REASSURE_OUTPUT_DIR` and leave `outputFile` unset.

If you use the Danger plugin, point its `inputFilePath` at `output.md` in the same directory.
