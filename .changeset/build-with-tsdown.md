---
"reassure": patch
"@callstack/reassure-cli": patch
"@callstack/reassure-compare": patch
"@callstack/reassure-danger": patch
"@callstack/reassure-logger": patch
"@callstack/reassure-measure": patch
---

chore: build the packages with `tsdown` instead of `react-native-builder-bob`. The public entry points stay the same, but the built files move from `lib/commonjs` and `lib/module` to `lib`. This also fixes two problems: `reassure --version` now prints the version instead of `unknown`, and the ESM build of `reassure-measure` can now find Testing Library.
