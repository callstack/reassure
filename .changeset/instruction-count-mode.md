---
'reassure': minor
'@callstack/reassure-cli': minor
'@callstack/reassure-measure': minor
'@callstack/reassure-compare': minor
'@callstack/reassure-instruction-counter': minor
---

feat: instruction count mode (`--mode instruction-count`, experimental). Measures CPU instructions retired by the JavaScript thread instead of time, through the new optional package `@callstack/reassure-instruction-counter`, with prebuilt binaries (Linux `perf_event_open`, macOS `thread_selfcounts`). The default is 5 runs. A change is significant from 2% for renders and 5% for functions. The results file records which counter was used, and results from different counters compare only render counts.
