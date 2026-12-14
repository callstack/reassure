# Project Structure

Reassure is a Yarn 4/Turbo monorepo. Packages live in `packages/*`:

- `packages/reassure` — public entry package and CLI shim
- `packages/measure` — render/function measurement APIs
- `packages/compare` — result comparison and reporting utilities
- `packages/cli` — command implementation for `reassure`
- `packages/logger` — shared logging
- `packages/danger` — Danger integration

Each package keeps source in `src/` and builds to `lib/`. Tests are colocated as `*.test.ts` / `*.test.tsx`, or under `__tests__/` where that package already uses that convention.

## Module format

Packages publish CommonJS only (`lib/commonjs` plus types in `lib/typescript`). This is deliberate: `measure`, `logger` and `reassure` run inside Jest, which loads them as CommonJS, and ESM consumers can import them through Node.js CommonJS interop. Do not add a dual CommonJS/ESM build; it brings back the dual-package hazard for `measure`'s module-level config.

Going ESM-only too early has a cost for every user: the React Native Jest preset does not transform `node_modules`, so each project would have to add Reassure packages to `transformIgnorePatterns`.

Move straight to ESM-only, not dual, when one of these happens:

- Reassure's minimum Node.js version is one where Jest can `require()` ESM (24.9+ per Jest docs), and the React Native test app loads an ESM-only Reassure without `transformIgnorePatterns` changes. Re-check this when dropping Node.js 22 (end of life in April 2027).
- Jest supports ESM without flags and the React Native Jest preset no longer compiles to CommonJS.
- React Native testing moves to an ESM-first runner that gives stable measurements.
- A dependency we need ships ESM with top-level `await`, which Node.js cannot `require()`.

Documentation lives in `docusaurus/`. The React Native validation app is in `test-apps/native/`, including `.perf.tsx` benchmark examples.
