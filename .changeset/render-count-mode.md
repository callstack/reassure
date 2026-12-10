---
"@callstack/reassure-measure": minor
"@callstack/reassure-cli": minor
"@callstack/reassure-compare": minor
---

feat: add render count mode for faster runs that check only render counts. `reassure --mode render-count` runs each scenario 3 times with no warmup runs (unless `runs` or `warmupRuns` are set explicitly), skips forced GC and keeps the optimizing JIT on. `reassure-measure` reads the mode from `REASSURE_MODE`; in this mode `measureFunction` and `measureAsyncFunction` skip the function, log one warning and write no measurement. `reassure-compare` records the mode in results metadata and, when either run used render count mode, reports only render count changes, without durations or run stability, and warns if the baseline and current modes differ.
