# Implementation Notes

Reasons for our own choices that names alone cannot explain. Update them together with the code. Facts from outside the code are next to the code, in `External fact:` and `Ref:` comments.

- **Redundant render indexes** (`packages/measure/src/redundant-renders.tsx`): the element tree is not available until the initial render finishes. The first tree belongs to the last initial render, so `initialRenderCount - 1` renders have no tree.
- **`mean` and `std`** are in `packages/measure/src/stats.ts` and `packages/compare/src/utils/stats.ts`. Keep both copies the same.
- **Console report** (`packages/compare/src/output/console.ts`): it does not repeat errors and warnings, because they are logged when they happen.
- **Dangerfile** (`packages/cli/src/commands/init.ts`): `reassure init` creates a JavaScript Dangerfile when there is none, because it is potentially less problematic than a TypeScript one.
