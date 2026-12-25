import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as logger from '@callstack/reassure-logger';
import { getGitBranch, getGitCommitHash } from '../git';

jest.mock('@callstack/reassure-logger', () => ({ warn: jest.fn() }));

const originalCwd = process.cwd();
const originalPath = process.env.PATH;
let tempDir: string;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'reassure-git-'));
  process.chdir(tempDir);
});

afterEach(() => {
  process.env.PATH = originalPath;
  process.chdir(originalCwd);
  rmSync(tempDir, { recursive: true, force: true });
});

function git(...args: string[]) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim();
}

function initRepoWithCommit() {
  git('init');
  git('checkout', '-b', 'feat/test');
  git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.com',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '--allow-empty',
    '-m',
    'test'
  );
}

test('returns the branch and the commit hash', () => {
  initRepoWithCommit();

  expect(getGitBranch()).toBe('feat/test');
  expect(getGitCommitHash()).toMatch(/^[0-9a-f]{40}$/);
  expect(logger.warn).not.toHaveBeenCalled();
});

test('returns HEAD as the branch for a detached commit', () => {
  initRepoWithCommit();
  git('checkout', '--detach');

  expect(getGitBranch()).toBe('HEAD');
});

test('returns undefined without a warning outside a git repository', () => {
  expect(getGitBranch()).toBeUndefined();
  expect(getGitCommitHash()).toBeUndefined();
  expect(logger.warn).not.toHaveBeenCalled();
});

test('warns when the repository has no commits', () => {
  git('init');

  expect(getGitCommitHash()).toBeUndefined();
  expect(logger.warn).toHaveBeenCalledWith('Failed to detect git commit hash', expect.anything());
});

test('warns when git is not installed', () => {
  process.env.PATH = tempDir;

  expect(getGitBranch()).toBeUndefined();
  expect(logger.warn).toHaveBeenCalledWith('Failed to detect git branch', expect.anything());
});
