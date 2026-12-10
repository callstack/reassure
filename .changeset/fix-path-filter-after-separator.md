---
"@callstack/reassure-cli": patch
---

fix: a path filter after `--` (e.g. `reassure -- src/List`) now selects the perf files to run instead of being read by Jest as an extra `--testMatch` pattern. Args after `--` are passed to Jest before the default `--testMatch`/`--testRegex` args.
