# Dependency updates

## Structural groups

| Group        | Packages                                                                                                                           | Risk | Notes                                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| React Native | `react`, `react-native`, `@react-native/*`, `@react-native-community/cli*`, `test-renderer`, `@types/react`, `react-is` resolution | high | Take the `react` version from the React Native template for the target version, not npm `latest`. Keep the `react-is` resolution equal to it. |

## Maintenance

Default delivery is draft PRs.

| Group        | Separate PR from | Additional checks                                               |
| ------------ | ---------------- | --------------------------------------------------------------- |
| React Native | minor            | Run the performance tests in `test-apps/native`                 |
| TypeScript   | major            | Compare the built `lib/typescript` files with the previous ones |

Smoke test the built CLI on the lowest Node.js version in `engines`. CI does not cover that version.

## Caps

| Package                      | Cap   | Reason                                                             | End condition                                         |
| ---------------------------- | ----- | ------------------------------------------------------------------ | ----------------------------------------------------- |
| `@babel/*` (direct dev deps) | `^7`  | `@react-native/jest-preset` has a peer on `@babel/core` 7          | The React Native Jest preset accepts Babel 8          |
| `typescript`                 | `^6`  | `typescript-eslint` 8 needs TypeScript below 6.1                   | A stable `typescript-eslint` supports TypeScript 7    |
| `chalk`                      | `4`   | Version 5 and later are ESM-only, and it loads in users' Jest runs | The packages ship ESM only                            |
| `yargs`                      | `^17` | Version 18 is ESM-only, and the CLI ships CommonJS                 | The CLI ships ESM, or `require(esm)` is tested for it |
| `strip-ansi`                 | `^6`  | Version 7 and later are ESM-only, and only Jest tests use it       | Jest tests run as ESM                                 |

## Areas

| Area         | Paths              | Update by default                                     |
| ------------ | ------------------ | ----------------------------------------------------- |
| main project | `.`, `packages/*`  | yes                                                   |
| test app     | `test-apps/native` | yes                                                   |
| docs site    | `docusaurus`       | no, until the planned move from Docusaurus to Rspress |
