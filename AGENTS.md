# Repository Guidelines

Reassure is a performance testing toolkit for React and React Native, structured as a pnpm/Turbo monorepo.

**Use pnpm, not Yarn or npm.**

## Key commands

- `pnpm validate` — build + lint + format check + typecheck + tests (run before handing off any change)
- `pnpm build` — build all packages
- `pnpm test` — run package Jest suites
- `pnpm test:test-app` — run the native test app Jest suite
- `pnpm typecheck` — TypeScript checks only
- `cd test-apps/native && pnpm reassure` — run performance benchmarks

## Agent scope rules

- Edit only `src/`, tests, and `website/`. Never modify generated `lib/` unless doing a release task.
- When behavior changes, update source, tests, and docs together.
- When a PR changes files in a package, write a real changeset without being asked. Never use an empty one (`pnpm changeset --empty`). See [Changesets](docs/agents/git-workflow.md#changesets).
- Preserve existing package patterns; keep edits scoped to the relevant package.

## Further reading

- [Project structure](docs/agents/structure.md)
- [Domain language](docs/agents/domain.md)
- [Coding style](docs/agents/style.md)
- [Implementation notes](docs/agents/implementation-notes.md)
- [Testing patterns](docs/agents/testing.md)
- [Git & PR workflow](docs/agents/git-workflow.md)
- [Dependency updates](docs/agents/deps-update.md)
