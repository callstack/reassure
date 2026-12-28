---
'reassure': minor
'@callstack/reassure-cli': minor
'@callstack/reassure-measure': minor
'@callstack/reassure-compare': minor
'@callstack/reassure-instruction-counter': minor
---

feat: instruction count mode (`--mode instruction-count`, experimental). Measures CPU instructions retired by the JavaScript thread instead of time, through a new native module (Linux `perf_event_open`, macOS `thread_selfcounts`). Results are steady enough to report changes below 1%. The results file records which counter was used, and results from different counters compare only render counts.
