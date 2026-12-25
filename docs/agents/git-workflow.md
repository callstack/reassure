# Git & PR Workflow

## Commit messages

Conventional-style subjects: `chore: update deps`, `feat: use async render`, `docs: update link`. Keep subjects short and imperative.

## Changesets

Every PR that changes files in a package needs a real changeset, including refactors, dependency updates, and tooling changes. Write it in the same PR, without waiting for a reminder. PRs that change no package files (for example, only docs or CI) need none.

Add a `.changeset/<short-name>.md` file by hand, because `yarn changeset` is interactive:

```md
---
'@callstack/reassure-cli': patch
'@callstack/reassure-measure': patch
---

chore: replace ESLint with Oxlint and sort imports
```

- **Packages**: list each package whose files changed.
- **Bump**: `patch` for fixes and chores, `minor` for new features, `major` for breaking changes.
- **Description**: say what changed in one or two sentences, with a conventional prefix. It goes into the changelog.
- Never commit an empty changeset (no packages or no description), even to make the CI check pass.
- When the PR's scope changes, update its changeset to match.

Before handing off, commit and run `yarn changeset status --since=origin/main`. It fails when a changed package has no changeset, but it accepts an empty one, so check the content too.

## Pull requests

- Reference the related issue
- Note any docs impact
- Confirm `yarn validate` passes
