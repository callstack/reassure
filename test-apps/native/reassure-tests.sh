#!/usr/bin/env bash
set -e 

REPO_ROOT=$(git rev-parse --show-toplevel)
BASELINE_BRANCH=${GITHUB_BASE_REF:="main"}

# The baseline or the current branch can be older than the move from Yarn to pnpm.
run() {
  if [ -f "$REPO_ROOT/pnpm-lock.yaml" ]; then
    pnpm "$@"
  else
    yarn "$@"
  fi
}

# Required for `git switch` on CI
git fetch origin

# Gather baseline perf measurements
git switch "$BASELINE_BRANCH"

# Next line is required because Reassure packages are imported from this monorepo and might require rebuilding.
run install
(cd "$REPO_ROOT" && run turbo run build)
run reassure --baseline

# Gather current perf measurements & compare results
git stash # Get rid of any local changes
git switch --detach -

# Next line is required because Reassure packages are imported from this monorepo and might require rebuilding.
run install
(cd "$REPO_ROOT" && run turbo run build)
run reassure

# Print the output file path
echo "🔷 Output file: .reassure/output.json"
cat .reassure/output.json

echo "🔷 Output file: .reassure/output.md"
cat .reassure/output.md
