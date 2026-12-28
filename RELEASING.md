# Releasing

We use Changeset to manage versions acros the monorepo.

Steps make a new release:

1. Run `pnpm run version`
2. Review and commit changes to `main` branch
3. Run `pnpm run publish`. It downloads the prebuilt binaries of the instruction counter from the latest `Prebuilds` run on `main`, so it needs a signed-in [GitHub CLI](https://cli.github.com). It stops before the publish if a binary is missing, or if the native code changed after that run. In that case, push the change, wait for the `Prebuilds` workflow and run the command again.
4. Run `git push && git push --tag`
