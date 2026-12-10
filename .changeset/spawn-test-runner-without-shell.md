---
"@callstack/reassure-cli": patch
---

fix: run the test runner without a shell. This removes the Node.js `DEP0190` warning, and test runner paths, `--testMatch`/`--testRegex` patterns and args after `--` are passed through intact, even with spaces, quotes or shell syntax. `TEST_RUNNER_ARGS` is split on whitespace, and single or double quotes group an argument with spaces. Backslash escapes and shell variables are not interpreted.
