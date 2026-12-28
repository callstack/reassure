import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compare } from '@callstack/reassure-compare';
import { checkInstructionCounter } from '@callstack/reassure-instruction-counter';
import * as logger from '@callstack/reassure-logger';
import * as nodeUtils from '../../utils/node';
import { run } from '../measure';

jest.mock('node:child_process', () => ({ spawnSync: jest.fn() }));
jest.mock('@callstack/reassure-instruction-counter', () => ({
  checkInstructionCounter: jest.fn(() => ({ backend: 'test:fake', details: 'fake' })),
}));
jest.mock('@callstack/reassure-compare', () => ({
  ...jest.requireActual('@callstack/reassure-compare'),
  compare: jest.fn(),
  formatMetadata: jest.fn(() => 'metadata'),
}));
jest.mock('@callstack/reassure-logger', () => ({
  ...jest.requireActual('@callstack/reassure-logger'),
  error: jest.fn(),
  log: jest.fn(),
}));
jest.mock('../../utils/git', () => ({
  getGitBranch: jest.fn(() => Promise.resolve('branch')),
  getGitCommitHash: jest.fn(() => Promise.resolve('hash')),
}));

const spawnSyncMock = jest.mocked(spawnSync);

const BASELINE_FILE = '.reassure/baseline.perf';
const RESULTS_FILE = '.reassure/current.perf';

describe('measure command', () => {
  const originalCwd = process.cwd();
  const originalRunner = process.env.TEST_RUNNER_PATH;
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'reassure-cli-'));
    process.chdir(tempDir);
    process.env.TEST_RUNNER_PATH = 'fake-jest';
    process.exitCode = undefined;
  });

  afterEach(() => {
    process.chdir(originalCwd);
    rmSync(tempDir, { recursive: true, force: true });
    process.exitCode = undefined;
    if (originalRunner === undefined) {
      delete process.env.TEST_RUNNER_PATH;
    } else {
      process.env.TEST_RUNNER_PATH = originalRunner;
    }
  });

  const options = { silent: true, verbose: false, compare: false };

  function mockTestRunner(writeTo: string[], status = 0) {
    spawnSyncMock.mockImplementation(() => {
      writeTo.forEach((file) => writeFileSync(file, JSON.stringify(createEntry('scenario')) + '\n', { flag: 'a' }));
      return { status } as ReturnType<typeof spawnSync>;
    });
  }

  function mockTestRunnerWritingEntries(file: string, names: string[]) {
    spawnSyncMock.mockImplementation(() => {
      names.forEach((name) => writeFileSync(file, JSON.stringify(createEntry(name)) + '\n', { flag: 'a' }));
      return { status: 0 } as ReturnType<typeof spawnSync>;
    });
  }

  function mockTestRunnerWritingRawLine(file: string, line: string) {
    spawnSyncMock.mockImplementation(() => {
      writeFileSync(file, line + '\n', { flag: 'a' });
      return { status: 0 } as ReturnType<typeof spawnSync>;
    });
  }

  it('succeeds when measurements go to the requested file', async () => {
    mockTestRunner([RESULTS_FILE]);

    await run(options);

    expect(process.exitCode).toBeUndefined();
    expect(readFileSync(RESULTS_FILE, 'utf8')).toContain('scenario');
    expect(existsSync(BASELINE_FILE)).toBe(false);
  });

  describe('mode', () => {
    function getSpawnCall() {
      const [, args = [], { env = {} } = {}] = spawnSyncMock.mock.calls[0];
      return { args, env };
    }

    function readHeader(file: string) {
      return JSON.parse(readFileSync(file, 'utf8').split('\n')[0]);
    }

    it('render-count mode drops duration-stabilizing Node flags and sets REASSURE_MODE', async () => {
      mockTestRunner([RESULTS_FILE]);

      await run({ ...options, mode: 'render-count' });

      const { args, env } = getSpawnCall();
      expect(args).toContain('--max-old-space-size=4096');
      expect(args).not.toContain('--expose-gc');
      expect(args).not.toContain('--max-opt=1');
      expect(args).not.toContain('--no-concurrent-sweeping');
      expect(env.REASSURE_MODE).toBe('render-count');
    });

    it('instruction-count mode checks the counter, passes its Node flags and sets REASSURE_MODE', async () => {
      mockTestRunner([RESULTS_FILE]);

      await run({ ...options, mode: 'instruction-count' });

      const { args, env } = getSpawnCall();
      expect(jest.mocked(checkInstructionCounter)).toHaveBeenCalled();
      expect(args).toContain('--no-sparkplug');
      expect(args).toContain('--min-semi-space-size=128');
      expect(args).not.toContain('--max-opt=1');
      expect(env.REASSURE_MODE).toBe('instruction-count');
      expect(readHeader(RESULTS_FILE).metadata).toMatchObject({
        mode: 'instruction-count',
        instructionCounter: `test:fake (${process.arch})`,
        nodeVersion: process.versions.node,
      });
    });

    it('instruction-count mode is announced as experimental, and default mode is not', async () => {
      mockTestRunner([RESULTS_FILE]);
      jest.mocked(logger.log).mockClear();

      await run({ ...options, mode: 'instruction-count' });
      expect(jest.mocked(logger.log).mock.calls.flat().join('\n')).toContain('Mode: instruction-count (experimental)');

      jest.mocked(logger.log).mockClear();
      await run({ ...options, mode: 'default' });
      expect(jest.mocked(logger.log).mock.calls.flat().join('\n')).not.toContain('experimental');
    });

    it('instruction-count mode stops before running tests when the counter does not work', async () => {
      jest.mocked(checkInstructionCounter).mockImplementationOnce(() => {
        throw new Error('The instruction counter (linux:perf_event_open) does not count');
      });
      jest.mocked(logger.error).mockClear();

      await run({ ...options, mode: 'instruction-count' });

      expect(spawnSyncMock).not.toHaveBeenCalled();
      expect(process.exitCode).toBe(1);
      expect(jest.mocked(logger.error).mock.calls.flat().join('\n')).toContain('does not count');
    });

    it('instruction-count mode says how to install the optional package when it is missing', async () => {
      jest.mocked(checkInstructionCounter).mockImplementationOnce(() => {
        throw new Error("Cannot find module '@callstack/reassure-instruction-counter'\nRequire stack: ...");
      });
      jest.mocked(logger.error).mockClear();

      await run({ ...options, mode: 'instruction-count' });

      expect(spawnSyncMock).not.toHaveBeenCalled();
      expect(jest.mocked(logger.error).mock.calls.flat().join('\n')).toContain('npm install -D');
    });

    it('default mode keeps the Node flags', async () => {
      mockTestRunner([RESULTS_FILE]);

      await run({ ...options, mode: 'default' });

      const { args, env } = getSpawnCall();
      expect(args).toContain('--expose-gc');
      expect(args).toContain('--no-concurrent-sweeping');
      expect(args).toContain('--max-opt=1');
      expect(env.REASSURE_MODE).toBe('default');
    });

    it('treats a missing mode as default', async () => {
      mockTestRunner([RESULTS_FILE]);

      await run(options);

      const { args, env } = getSpawnCall();
      expect(args).toContain('--no-concurrent-sweeping');
      expect(env.REASSURE_MODE).toBe('default');
      expect(readHeader(RESULTS_FILE).metadata.mode).toBe('default');
    });

    it('writes the mode to the header of the current and baseline files', async () => {
      mockTestRunner([RESULTS_FILE]);
      await run({ ...options, mode: 'render-count' });
      expect(readHeader(RESULTS_FILE).metadata.mode).toBe('render-count');

      mockTestRunner([BASELINE_FILE]);
      await run({ ...options, baseline: true, mode: 'render-count' });
      expect(readHeader(BASELINE_FILE).metadata.mode).toBe('render-count');
    });
  });

  describe('test runner command', () => {
    const originalRunnerArgs = process.env.TEST_RUNNER_ARGS;

    afterEach(() => {
      if (originalRunnerArgs === undefined) {
        delete process.env.TEST_RUNNER_ARGS;
      } else {
        process.env.TEST_RUNNER_ARGS = originalRunnerArgs;
      }
    });

    function getSpawnCall() {
      const [command, args = [], spawnOptions = {}] = spawnSyncMock.mock.calls[0];
      return { command, args, spawnOptions };
    }

    it('runs the current Node binary without a shell', async () => {
      process.env.TEST_RUNNER_PATH = '/path with spaces/jest';
      mockTestRunner([RESULTS_FILE]);

      await run(options);

      const { command, args, spawnOptions } = getSpawnCall();
      expect(command).toBe(process.execPath);
      expect(spawnOptions.shell).toBeUndefined();
      expect(args).toContain('/path with spaces/jest');
    });

    it('passes each test match pattern as its own arg', async () => {
      mockTestRunner([RESULTS_FILE]);

      await run({ ...options, testMatch: ['**/a b/*.perf.tsx', '**/$HOME/"x".tsx'] });

      const { args } = getSpawnCall();
      expect(args.slice(-4)).toEqual(['--runInBand', '--testMatch', '**/a b/*.perf.tsx', '**/$HOME/"x".tsx']);
    });

    it('passes passthrough args unchanged', async () => {
      mockTestRunner([RESULTS_FILE]);

      await run({ ...options, _: ['-t', 'renders "big" list; rm -rf /'] });

      const { args } = getSpawnCall();
      expect(args.slice(-2)).toEqual(['-t', 'renders "big" list; rm -rf /']);
    });

    it('splits TEST_RUNNER_ARGS on whitespace', async () => {
      process.env.TEST_RUNNER_ARGS = ' --runInBand  --testMatch=**/*.perf.tsx\t--ci ';
      mockTestRunner([RESULTS_FILE]);

      await run(options);

      const { args } = getSpawnCall();
      expect(args.slice(-3)).toEqual(['--runInBand', '--testMatch=**/*.perf.tsx', '--ci']);
    });

    it('unquotes quoted TEST_RUNNER_ARGS values', async () => {
      process.env.TEST_RUNNER_ARGS = `--runInBand --testMatch "**/fib.perf.tsx" '**/a b/*.perf.tsx' --name="x y" ""`;
      mockTestRunner([RESULTS_FILE]);

      await run(options);

      const { args } = getSpawnCall();
      expect(args.slice(-6)).toEqual([
        '--runInBand',
        '--testMatch',
        '**/fib.perf.tsx',
        '**/a b/*.perf.tsx',
        '--name=x y',
        '',
      ]);
    });
  });

  it('fails when a current run writes to the baseline file', async () => {
    mkdirAndWriteBaseline();
    mockTestRunner([BASELINE_FILE]);

    await run(options);

    expect(process.exitCode).toBe(1);
  });

  it('fails when a baseline run writes to the current file', async () => {
    mockTestRunner([RESULTS_FILE]);

    await run({ ...options, baseline: true });

    expect(process.exitCode).toBe(1);
  });

  it('reports an unsupported Node.js version as a logged error without running tests', async () => {
    const unsupportedVersionMessage = `Node.js version ${nodeUtils.MIN_NODE_VERSION} or higher is required to run performance tests (current: 22.11.0)`;
    const realAssertSupportedNodeVersion = nodeUtils.assertSupportedNodeVersion;
    const assertSpy = jest.spyOn(nodeUtils, 'assertSupportedNodeVersion').mockImplementation(() => {
      realAssertSupportedNodeVersion('22.11.0');
    });
    jest.mocked(logger.error).mockClear();
    spawnSyncMock.mockClear();

    try {
      await expect(run(options)).resolves.toBeUndefined();
    } finally {
      assertSpy.mockRestore();
    }

    expect(process.exitCode).toBe(1);
    expect(jest.mocked(logger.error).mock.calls.flat().join('\n')).toContain(unsupportedVersionMessage);
    expect(spawnSyncMock).not.toHaveBeenCalled();
  });

  it('does not swallow unexpected errors from the Node.js version check', async () => {
    const assertSpy = jest.spyOn(nodeUtils, 'assertSupportedNodeVersion').mockImplementation(() => {
      throw new TypeError('unexpected failure');
    });
    jest.mocked(logger.error).mockClear();
    spawnSyncMock.mockClear();

    try {
      await expect(run(options)).rejects.toThrow('unexpected failure');
    } finally {
      assertSpy.mockRestore();
    }

    expect(jest.mocked(logger.error)).not.toHaveBeenCalled();
    expect(spawnSyncMock).not.toHaveBeenCalled();
  });

  it('reports a wrong results file even when the test run fails', async () => {
    mkdirAndWriteBaseline();
    mockTestRunner([BASELINE_FILE], 1);
    jest.mocked(logger.error).mockClear();

    await run(options);

    expect(process.exitCode).toBe(1);
    expect(jest.mocked(logger.error).mock.calls.flat().join('\n')).toContain('instead of');
  });

  it('does not blame the plugin when the other file is deleted or touched', async () => {
    mkdirAndWriteBaseline();
    spawnSyncMock.mockImplementation(() => {
      rmSync(BASELINE_FILE);
      return { status: 0 } as ReturnType<typeof spawnSync>;
    });

    await run(options);

    expect(process.exitCode).toBeUndefined();
  });

  it('fails a baseline run that records the same test name twice and names the test', async () => {
    mockTestRunnerWritingEntries(BASELINE_FILE, ['renders list', 'renders list']);
    jest.mocked(logger.error).mockClear();

    await run({ ...options, baseline: true });

    expect(process.exitCode).toBe(1);
    expect(jest.mocked(logger.error).mock.calls.flat().join('\n')).toContain('"renders list" recorded 2 times');
  });

  it('fails a current run that records the same test name twice without comparing', async () => {
    mkdirAndWriteBaseline();
    mockTestRunnerWritingEntries(RESULTS_FILE, ['renders list', 'renders list']);
    jest.mocked(compare).mockClear();

    await run({ ...options, compare: true });

    expect(process.exitCode).toBe(1);
    expect(compare).not.toHaveBeenCalled();
  });

  it('fails a run whose results file has a line that is not valid JSON', async () => {
    mockTestRunnerWritingRawLine(BASELINE_FILE, '{"name":"renders list","meanDura');
    jest.mocked(logger.error).mockClear();
    jest.mocked(logger.log).mockClear();

    await run({ ...options, baseline: true });

    expect(process.exitCode).toBe(1);
    expect(jest.mocked(logger.error).mock.calls.flat().join('\n')).toContain('Invalid Baseline performance file');
    expect(jest.mocked(logger.log).mock.calls.flat().join('\n')).not.toContain('Written');
  });

  it('fails a run whose results file has an entry that does not match the schema', async () => {
    const incompleteEntry = { ...createEntry('renders list'), meanDuration: undefined };
    mockTestRunnerWritingRawLine(BASELINE_FILE, JSON.stringify(incompleteEntry));
    jest.mocked(logger.log).mockClear();

    await run({ ...options, baseline: true });

    expect(process.exitCode).toBe(1);
    expect(jest.mocked(logger.log).mock.calls.flat().join('\n')).not.toContain('Written');
  });

  it('accepts a run that records each test name once', async () => {
    mockTestRunnerWritingEntries(BASELINE_FILE, ['renders list', 'sorts items']);

    await run({ ...options, baseline: true });

    expect(process.exitCode).toBeUndefined();
  });

  it('does not flag the other file when it was untouched by the run', async () => {
    mkdirAndWriteBaseline();
    mockTestRunner([RESULTS_FILE]);

    await run(options);

    expect(process.exitCode).toBeUndefined();
  });
});

function mkdirAndWriteBaseline() {
  mkdirSync('.reassure', { recursive: true });
  writeFileSync(BASELINE_FILE, '{"metadata":{}}\n');
}

function createEntry(name: string) {
  return {
    name,
    testPath: 'src/List.perf-test.tsx',
    type: 'render',
    runs: 1,
    meanDuration: 1,
    stdevDuration: 0,
    durations: [1],
    meanCount: 1,
    stdevCount: 0,
    counts: [1],
  };
}
