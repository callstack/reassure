import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const PACKAGE_ROOT = path.resolve(import.meta.dirname, '..');
const PREBUILDS = path.join(PACKAGE_ROOT, 'prebuilds');
const FILE_NAME = 'instruction_counter.node';
const RELEASE_PLATFORMS = ['darwin-arm64', 'linux-arm64', 'linux-x64'];
const NATIVE_SOURCES = ['native', 'binding.gyp'];

function run(command, args) {
  const { status, stdout, error } = spawnSync(command, args, {
    cwd: PACKAGE_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (error) {
    throw error;
  }
  if (status !== 0) {
    throw new Error([command, ...args, 'failed with exit code', status].join(' '));
  }
  return stdout.trim();
}

function saveHostBuild() {
  const directory = path.join(PREBUILDS, `${process.platform}-${process.arch}`);
  mkdirSync(directory, { recursive: true });
  cpSync(path.join(PACKAGE_ROOT, 'build/Release', FILE_NAME), path.join(directory, FILE_NAME));
}

function assertAllPlatforms() {
  const missing = RELEASE_PLATFORMS.filter((platform) => !existsSync(path.join(PREBUILDS, platform, FILE_NAME)));
  if (missing.length > 0) {
    throw new Error(`Prebuilt binaries are missing for: ${missing.join(', ')}. Run "pnpm prebuilds:download".`);
  }
}

function downloadFromMain() {
  const listRuns =
    'run list --workflow prebuilds.yml --branch main --status success --limit 1 --json databaseId,headSha';
  const [latestRun] = JSON.parse(run('gh', listRuns.split(' ')));
  if (!latestRun) {
    throw new Error('There is no successful "Prebuilds" run on the main branch.');
  }

  run('git', ['diff', '--exit-code', '--stat', latestRun.headSha, '--', ...NATIVE_SOURCES]);
  rmSync(PREBUILDS, { recursive: true, force: true });
  run('gh', ['run', 'download', String(latestRun.databaseId), '--name', 'prebuilds', '--dir', PREBUILDS]);
  assertAllPlatforms();
}

const COMMANDS = { save: saveHostBuild, check: assertAllPlatforms, download: downloadFromMain };

const command = COMMANDS[process.argv[2]];
if (!command) {
  throw new Error(`Use one of: ${Object.keys(COMMANDS).join(', ')}`);
}
command();
