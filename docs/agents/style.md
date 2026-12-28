# Coding Style

## File naming

- kebab-case for all source files: `measure-function.tsx`
- PascalCase only for React components

## Module structure

Prefer small modules. Each package exports through its `src/index.ts` — add new public symbols there explicitly.

## Formatter config

Oxfmt is the formatter. Keep shared whitespace, quote, and line-length settings in `.editorconfig` when possible; use `.oxfmtrc.json` only for options EditorConfig cannot express. Run `pnpm format:check` to check formatting and `pnpm format` to fix it. Oxfmt also sorts imports.

## Linter config

Oxlint is the linter. The rules come from [`@callstack/oxlint-preset`](https://github.com/callstack/oxlint-preset): `oxlint.config.mts` uses the `react` preset for the packages, and `test-apps/native/oxlint.config.mts` uses the `react-native` preset for the test app.

- Linting needs Node.js 22.18 or later. Type-aware rules read the built types, so run `pnpm build` first.
- Oxlint also reports TypeScript errors. It uses TypeScript 7 through `tsrs`, while `pnpm typecheck` uses the TypeScript version of this repo.
- All rules are errors. To suppress one, use `// oxlint-disable-next-line <rule> -- <reason>`. Unused suppressions are errors too. Turn a rule off in the config only when it does not fit a whole file.
- Comments are errors, except JSDoc on the public API (`jsdoc: 'public'`), suppressions with a reason, license headers, and two templates of up to 4 lines:
  - `// External fact: <text>` for a limit or behavior of a platform, tool, or library.
  - `// Ref: <ref>` for the source of copied code or a value, or for a related issue or PR.
- The public API is what each `packages/*/src/index.ts` exports. For the rest, use a better name or a smaller function. Do not use a template to excuse our own choice: put its reason in [Implementation notes](implementation-notes.md).
- `eslint-plugin-n` reports dev dependencies that package code imports. The preset has no rule for this.
- JS plugins are in alpha in Oxlint, so an Oxlint update can break them.
