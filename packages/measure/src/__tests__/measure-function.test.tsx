import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { measureAsyncFunction } from '../measure-async-function';
import { measureFunction } from '../measure-function';
import { setHasShownFlagsOutput } from '../output';

// Exponentially slow function
function fib(n: number): number {
  if (n <= 1) {
    return n;
  }

  return fib(n - 1) + fib(n - 2);
}

test('measureFunction captures results', async () => {
  const fn = jest.fn(() => fib(5));
  const results = await measureFunction(fn, { runs: 1, warmupRuns: 0, writeFile: false });

  expect(fn).toHaveBeenCalledTimes(1);
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(1);
  expect(results.counts).toEqual([1]);
});

test('measureAsyncFunction captures results', async () => {
  const fn = jest.fn(async () => {
    await Promise.resolve();
    return fib(5);
  });
  const results = await measureAsyncFunction(fn, { runs: 1, warmupRuns: 0, writeFile: false });

  expect(fn).toHaveBeenCalledTimes(1);
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(1);
  expect(results.counts).toEqual([1]);
});

test('measureFunction runs specified number of times', async () => {
  const fn = jest.fn(() => fib(5));
  const results = await measureFunction(fn, { runs: 20, warmupRuns: 0, writeFile: false });

  expect(fn).toHaveBeenCalledTimes(20);
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(20);
  expect(results.durations.length + (results.outlierDurations?.length ?? 0)).toBe(20);
  expect(results.counts).toHaveLength(20);
  expect(results.meanCount).toBe(1);
  expect(results.stdevCount).toBe(0);
});

test('measureFunction applies "warmupRuns" option', async () => {
  const fn = jest.fn(() => fib(5));
  const results = await measureFunction(fn, { runs: 10, warmupRuns: 1, writeFile: false });

  expect(fn).toHaveBeenCalledTimes(11);
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(10);
  expect(results.durations.length + (results.outlierDurations?.length ?? 0)).toBe(10);
  expect(results.counts).toHaveLength(10);
  expect(results.meanCount).toBe(1);
  expect(results.stdevCount).toBe(0);
});

test('measureFunction executes setup and cleanup functions for each run', async () => {
  const fn = jest.fn(() => fib(5));
  const beforeFn = jest.fn();
  const afterFn = jest.fn();
  const results = await measureFunction(fn, {
    runs: 10,
    warmupRuns: 1,
    writeFile: false,
    beforeEach: beforeFn,
    afterEach: afterFn,
  });

  expect(beforeFn).toHaveBeenCalledTimes(11);
  expect(fn).toHaveBeenCalledTimes(11);
  expect(afterFn).toHaveBeenCalledTimes(11);
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(10);
  expect(results.durations.length + (results.outlierDurations?.length ?? 0)).toBe(10);
  expect(results.counts).toHaveLength(10);
});

const errorsToIgnore = ['❌ Measure code is running under incorrect Node.js configuration.'];
const realConsole = jest.requireActual<Console>('console');

beforeEach(() => {
  jest.spyOn(realConsole, 'error').mockImplementation((message: string) => {
    if (!errorsToIgnore.some((error) => message.includes(error))) {
      realConsole.error(message);
    }
  });
});

test('measureFunction should log error when running under incorrect node flags', async () => {
  setHasShownFlagsOutput(false);
  const results = await measureFunction(jest.fn(), { runs: 1, writeFile: false });

  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(1);
  const consoleErrorCalls = jest.mocked(realConsole.error).mock.calls;
  expect(stripVTControlCharacters(consoleErrorCalls[0][0])).toMatchInlineSnapshot(`
    "❌ Measure code is running under incorrect Node.js configuration.
    Performance test code should be run in Jest with certain Node.js flags to increase measurements stability.
    Make sure you use the Reassure CLI and run it using "reassure" command."
  `);
});

describe('render count mode', () => {
  let outputFile: string;

  beforeEach(() => {
    process.env.REASSURE_MODE = 'render-count';
    outputFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'reassure-')), 'output.perf');
    process.env.REASSURE_OUTPUT_FILE = outputFile;
  });

  afterEach(() => {
    delete process.env.REASSURE_MODE;
    delete process.env.REASSURE_OUTPUT_FILE;
    jest.restoreAllMocks();
  });

  test('measureFunction and measureAsyncFunction skip fn, write nothing and warn once', async () => {
    const warnSpy = jest.spyOn(realConsole, 'warn').mockImplementation(() => {});
    const fn = jest.fn(() => fib(5));
    const asyncFn = jest.fn(() => Promise.resolve(fib(5)));

    const results = await measureFunction(fn);
    const asyncResults = await measureAsyncFunction(asyncFn);
    await measureFunction(fn);

    expect(fn).not.toHaveBeenCalled();
    expect(asyncFn).not.toHaveBeenCalled();
    expect(fs.existsSync(outputFile)).toBe(false);
    expect(results).toMatchObject({ runs: 0, durations: [], counts: [], meanDuration: 0, meanCount: 0 });
    expect(asyncResults).toEqual(results);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(stripVTControlCharacters(warnSpy.mock.calls[0][0])).toContain('skipped in render count mode');
  });
});
