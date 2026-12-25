import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { bin } from '../../package.json';

const CLI_PATH = resolve(__dirname, '../..', bin.reassure);
const MEASURE_PATH = require.resolve('@callstack/reassure-measure');
const CLI_TIMEOUT = 60_000;

describe('REASSURE_OUTPUT_DIR', () => {
  let rootDir: string;

  beforeEach(() => {
    rootDir = realpathSync(mkdtempSync(join(tmpdir(), 'reassure-monorepo-')));
    writeFileSync(join(rootDir, 'package.json'), JSON.stringify({ name: 'monorepo', private: true }));
    writeFileSync(join(rootDir, 'jest.config.js'), `module.exports = { testEnvironment: 'node', transform: {} };\n`);
    createPackage('alpha');
    createPackage('beta');
  });

  afterEach(() => {
    rmSync(rootDir, { recursive: true, force: true });
  });

  function createPackage(name: string) {
    const packageDir = join(rootDir, 'packages', name);
    mkdirSync(packageDir, { recursive: true });
    writeFileSync(
      join(packageDir, 'scenario.perf.js'),
      `const { measureFunction } = require(${JSON.stringify(MEASURE_PATH)});\n` +
        `test('${name} scenario', async () => {\n` +
        `  await measureFunction(() => {}, { runs: 2, warmupRuns: 0 });\n` +
        `});\n`
    );
  }

  function runReassureFromRoot(packageName: string, args: string[]) {
    const env: NodeJS.ProcessEnv = { ...process.env, REASSURE_OUTPUT_DIR: `packages/${packageName}/.reassure` };
    delete env.TEST_RUNNER_PATH;
    delete env.TEST_RUNNER_ARGS;

    const result = spawnSync(
      process.execPath,
      [CLI_PATH, ...args, '--testMatch', `<rootDir>/packages/${packageName}/**/*.perf.js`],
      {
        cwd: rootDir,
        encoding: 'utf8',
        env,
      }
    );

    if (result.status !== 0) {
      throw new Error(`Reassure failed for ${packageName}:\n${result.stdout}\n${result.stderr}`);
    }
  }

  function readResult(packageName: string, file: string) {
    return readFileSync(join(rootDir, 'packages', packageName, '.reassure', file), 'utf8');
  }

  function readPerfFile(packageName: string, file: string) {
    const [header, ...entries] = readResult(packageName, file)
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    return { commitHash: header.metadata.commitHash, names: entries.map((entry) => entry.name) };
  }

  it(
    'keeps baselines and reports of two packages run from the same root separate',
    () => {
      runReassureFromRoot('alpha', ['--baseline', '--branch', 'main', '--commit-hash', 'baseline-a']);
      runReassureFromRoot('beta', ['--baseline', '--branch', 'main', '--commit-hash', 'baseline-b']);
      runReassureFromRoot('alpha', ['--branch', 'feature', '--commit-hash', 'current-a']);
      runReassureFromRoot('beta', ['--branch', 'feature', '--commit-hash', 'current-b']);

      for (const [name, otherName, suffix] of [
        ['alpha', 'beta', 'a'],
        ['beta', 'alpha', 'b'],
      ]) {
        const scenario = `${name} scenario`;

        expect(readdirSync(join(rootDir, 'packages', name, '.reassure')).sort()).toEqual([
          'baseline.perf',
          'current.perf',
          'output.json',
          'output.md',
        ]);
        expect(readPerfFile(name, 'baseline.perf')).toEqual({ commitHash: `baseline-${suffix}`, names: [scenario] });
        expect(readPerfFile(name, 'current.perf')).toEqual({ commitHash: `current-${suffix}`, names: [scenario] });

        const report = JSON.parse(readResult(name, 'output.json'));
        expect(report.metadata.baseline.commitHash).toBe(`baseline-${suffix}`);
        expect(report.metadata.current.commitHash).toBe(`current-${suffix}`);
        expect([...report.significant, ...report.meaningless].map((entry) => entry.name)).toEqual([scenario]);
        expect(report.added).toEqual([]);
        expect(report.removed).toEqual([]);

        expect(readResult(name, 'output.md')).toContain(scenario);
        expect(readResult(name, 'output.md')).not.toContain(`${otherName} scenario`);
      }

      expect(existsSync(join(rootDir, '.reassure'))).toBe(false);
    },
    CLI_TIMEOUT
  );
});
