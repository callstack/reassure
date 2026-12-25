# Coding Style

## File naming

- kebab-case for all source files: `measure-function.tsx`
- PascalCase only for React components

## Module structure

Prefer small modules. Each package exports through its `src/index.ts` — add new public symbols there explicitly.

## Formatter config

Oxfmt is the formatter. Keep shared whitespace, quote, and line-length settings in `.editorconfig` when possible; use `.oxfmtrc.json` only for options EditorConfig cannot express. Run `yarn format:check` to check formatting and `yarn format` to fix it. Oxfmt also sorts imports.

## Linter config

Oxlint is the linter. The root `.oxlintrc.json` covers the packages, and `test-apps/native/.oxlintrc.json` covers the test app. Type-aware rules read the built types, so run `yarn build` first. `eslint-plugin-n` and `@react-native/eslint-plugin` run through Oxlint JS plugins, which are in alpha.
