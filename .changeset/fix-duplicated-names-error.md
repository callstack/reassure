---
"@callstack/reassure-compare": patch
"@callstack/reassure-cli": patch
---

fix: report duplicated test names right away and say which tests they are (#567). `reassure` and `reassure --baseline` now fail as soon as their results file contains the same test name more than once, instead of on the next compare. The error lists each duplicated name with its test files and common causes. `reassure-compare` shows the same readable error, and exports `validateResultsFile` and `DuplicatedNamesError`.
