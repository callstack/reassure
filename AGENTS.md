# Repository Guidelines

Reassure is a performance testing toolkit for React and React Native, structured as a Yarn 4/Turbo monorepo.

**Use Yarn, not npm.**

## Key commands

- `yarn validate` — build + lint + format check + typecheck + tests (run before handing off any change)
- `yarn build` — build all packages
- `yarn test` — run package Jest suites
- `yarn test:test-app` — run the native test app Jest suite
- `yarn typecheck` — TypeScript checks only
- `cd test-apps/native && yarn reassure` — run performance benchmarks

## Agent scope rules

- Edit only `src/`, tests, and `website/`. Never modify generated `lib/` unless doing a release task.
- When behavior changes, update source, tests, and docs together.
- When a PR changes files in a package, write a real changeset without being asked. Never use an empty one (`yarn changeset --empty`). See [Changesets](docs/agents/git-workflow.md#changesets).
- Preserve existing package patterns; keep edits scoped to the relevant package.

## Further reading

- [Project structure](docs/agents/structure.md)
- [Domain language](docs/agents/domain.md)
- [Coding style](docs/agents/style.md)
- [Testing patterns](docs/agents/testing.md)
- [Git & PR workflow](docs/agents/git-workflow.md)
- [Dependency updates](docs/agents/deps-update.md)
