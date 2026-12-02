---
"@callstack/reassure-compare": minor
"@callstack/reassure-measure": minor
---

feat: don't report scenarios from test files the current run skipped as removed. `reassure-measure` records each scenario's test file (`testPath`), and `reassure-compare` reports a baseline scenario as removed only when the current run ran its test file or the file no longer exists.
