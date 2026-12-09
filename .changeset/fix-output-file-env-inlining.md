---
"@callstack/reassure-measure": patch
"@callstack/reassure-cli": patch
---

fix: stop `reassure` from writing current measurements to `baseline.perf` when a build-time plugin inlines environment variables and Jest reuses a cached transform (#567). `reassure-measure` now reads `REASSURE_OUTPUT_FILE` each time it writes a record. `reassure-cli` fails with an explanation if a run writes to the other results file.
