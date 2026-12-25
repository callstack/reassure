import { execFileSync } from 'node:child_process';
import * as logger from '@callstack/reassure-logger';

export function getGitBranch(): string | undefined {
  return gitRevParse(['--abbrev-ref', 'HEAD'], 'branch');
}

export function getGitCommitHash(): string | undefined {
  return gitRevParse(['HEAD'], 'commit hash');
}

function gitRevParse(args: string[], label: string): string | undefined {
  try {
    const output = execFileSync('git', ['rev-parse', ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      // Keep error messages in English, so that we can recognize them
      env: { ...process.env, LC_ALL: 'C' },
    });
    return output.trim() || undefined;
  } catch (error) {
    if (!String(error).includes('not a git repository')) {
      logger.warn(`Failed to detect git ${label}`, error);
    }

    return undefined;
  }
}
