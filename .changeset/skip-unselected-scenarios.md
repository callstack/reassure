---
"@callstack/reassure-compare": minor
"@callstack/reassure-measure": minor
---

feat: report scenarios from test files the current run didn't measure as skipped instead of removed. `reassure-measure` records each scenario's test file (`testPath`). `reassure-compare` lists a baseline scenario under "Skipped" when its test file still exists but recorded no entries in the current run, and leaves skipped scenarios out of the baseline run stability.
