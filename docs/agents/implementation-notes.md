# Implementation Notes

Reasons for our own choices that names alone cannot explain. Update them together with the code. Facts from outside the code are next to the code, in `External fact:` and `Ref:` comments.

- **`mean` and `std`** are in `packages/measure/src/stats.ts` and `packages/compare/src/utils/stats.ts`. Keep both copies the same.
- **Console report** (`packages/compare/src/output/console.ts`): it does not repeat errors and warnings, because they are logged when they happen.
- **Dangerfile** (`packages/cli/src/commands/init.ts`): `reassure init` creates a JavaScript Dangerfile when there is none, because it is potentially less problematic than a TypeScript one.
- **Instruction count mode, compared value** (`getEntryDuration` in `packages/compare/src/utils/format.ts`): it uses the lowest run, because extra work in a run (GC, timers) only adds instructions. The median flipped between levels when some runs did about 3% extra work.
- **Instruction count mode, thresholds** (`packages/compare/src/compare.ts`): fixed thresholds replace the z-test, which treats the baseline mean as exact and flags tiny differences between nearly identical runs. The values come from same-code runs on CI: renders stay within about 1.3%, functions within a few percent. The minimum absolute difference stops tiny scenarios from flipping.
- **Instruction count mode, percent changes**: they have two decimals, because changes below 0.5% are real.
- **Instruction count mode, outliers** (`getDefaultRemoveOutliers` in `packages/measure/src/config.ts`): they are kept, because a different count is real work. Dropping a run in one process but not in the other moves the mean.
- **Instruction count mode, GC** (`prepareFunctionRun` in `packages/measure/src/measure-helpers.tsx`): a minor GC before each function run empties the young generation, so that no scavenge lands inside the run.
- **Mixed modes** (`getComparisonMode` in `packages/compare/src/compare.ts`): durations in different modes have different units or are absent, so only render counts are compared.
- **Native counter path** (`packages/instruction-counter/src/index.ts`): it is resolved from the package root, so that it works from both `lib/` and `src/`.
