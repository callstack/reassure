> For AI agents: the complete documentation index is available at https://oss.callstack.com/reassure/llms.txt, the full documentation bundle is available at https://oss.callstack.com/reassure/llms-full.txt.

# Troubleshooting

## Measurements were written to the wrong file

`reassure` fails with:

```
Performance measurements were written to .reassure/baseline.perf instead of .reassure/current.perf.
```

(or the reverse, for `reassure --baseline`). Reassure passes the output path to Jest through the `REASSURE_OUTPUT_FILE` environment variable. If a build-time plugin inlines environment variables into Reassure code (for example `babel-plugin-transform-inline-environment-variables`), the path from the first run is baked into Jest's transform cache and later runs write to the wrong file.

To fix it:

1. Exclude Reassure packages (`@callstack/reassure-*`, `reassure`) from the plugin or transformation, e.g. through `ignore`/`exclude` options or `transformIgnorePatterns`.
2. Run `jest --clearCache`.
3. Re-run both `reassure --baseline` and `reassure`.

## Results contain more than one record with the same test name

`reassure` or `reassure --baseline` fails with:

```
Your performance results contain more than one record with the same test name:
 - "renders list" recorded 2 times in src/A.perf-test.tsx, src/B.perf-test.tsx
```

Reassure matches baseline and current results by test name, so each test name must be recorded once per run. Common causes:

- A test calls `measureRenders`, `measureFunction` or `measureAsyncFunction` more than once. Split it into one test per measurement.
- Tests with the same name in different test files or `describe` blocks. Rename one of them.
- `test.each` with a title that does not include its parameters. Add a placeholder, e.g. `test.each([10, 1000])('sorts %i items', ...)`.
- `jest.retryTimes` retried a test that had already recorded a measurement. Remove retries from performance tests, or make the test pass on the first attempt.

Then re-run `reassure --baseline` and `reassure`.
