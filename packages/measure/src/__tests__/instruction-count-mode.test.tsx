import * as React from 'react';
import { View } from 'react-native';
import { configure, getDefaultRemoveOutliers, getMode, resetToDefaults } from '../config';
import { measureAsyncFunction } from '../measure-async-function';
import { measureFunction } from '../measure-function';
import { measureRenders } from '../measure-renders';

// The counter is faked: tests set how many instructions the "CPU" has retired.
let mockRetiredInstructions = 0;
let mockInstructionsPerRead = 0;

jest.mock('@callstack/reassure-instruction-counter', () => ({
  getInstructionCounter: () => ({
    backend: 'test:fake',
    readThreadInstructions: () => (mockRetiredInstructions += mockInstructionsPerRead),
  }),
}));

const originalGc = global.gc;
let gcCalls: unknown[] = [];

beforeEach(() => {
  process.env.REASSURE_MODE = 'instruction-count';
  mockRetiredInstructions = 0;
  mockInstructionsPerRead = 0;
  gcCalls = [];
  global.gc = ((options?: unknown) => {
    gcCalls.push(options);
  }) as typeof global.gc;
});

afterEach(() => {
  delete process.env.REASSURE_MODE;
  global.gc = originalGc;
  resetToDefaults();
});

test('reads the instruction-count mode from REASSURE_MODE', () => {
  expect(getMode()).toBe('instruction-count');
});

test('measureFunction reports millions of instructions', async () => {
  const results = await measureFunction(
    () => {
      mockRetiredInstructions += 2_500_000;
    },
    { runs: 3, warmupRuns: 0, writeFile: false }
  );

  expect(results.durations).toEqual([2.5, 2.5, 2.5]);
});

test('measureAsyncFunction reports millions of instructions', async () => {
  const results = await measureAsyncFunction(
    async () => {
      await Promise.resolve();
      mockRetiredInstructions += 1_000_000;
    },
    { runs: 2, warmupRuns: 0, writeFile: false }
  );

  expect(results.durations).toEqual([1, 1]);
});

test('runs a minor GC before each function run, after beforeEach', async () => {
  const events: string[] = [];
  global.gc = ((options?: { type?: string }) => {
    events.push(`gc:${options?.type}`);
  }) as typeof global.gc;

  await measureFunction(() => events.push('run'), {
    runs: 2,
    warmupRuns: 1,
    writeFile: false,
    beforeEach: () => {
      events.push('beforeEach');
    },
  });

  expect(events).toEqual([
    'beforeEach',
    'gc:minor',
    'run',
    'beforeEach',
    'gc:minor',
    'run',
    'beforeEach',
    'gc:minor',
    'run',
  ]);
});

test('keeps outliers by default, since a different count is real work', async () => {
  const costs = [1_000_000, 1_000_000, 1_000_000, 1_000_000, 50_000_000];
  let run = 0;
  const results = await measureFunction(
    () => {
      mockRetiredInstructions += costs[run++];
    },
    { runs: 5, warmupRuns: 0, writeFile: false }
  );

  expect(getDefaultRemoveOutliers()).toBe(false);
  expect(results.durations).toEqual([1, 1, 1, 1, 50]);
  expect(results.outlierDurations).toBeUndefined();
});

test('still removes outliers when configured to', () => {
  configure({ removeOutliers: true });

  expect(getDefaultRemoveOutliers()).toBe(true);
});

test('measureRenders reports render durations from the instruction clock and restores performance.now', async () => {
  const originalNow = global.performance.now;
  mockInstructionsPerRead = 1_000_000;

  const results = await measureRenders(<View />, { runs: 2, warmupRuns: 0, writeFile: false });

  expect(results.durations).toHaveLength(2);
  for (const duration of results.durations) {
    // Every clock read advances by exactly one million instructions, so durations are whole numbers of millions.
    expect(duration).toBeGreaterThan(0);
    expect(Number.isInteger(duration)).toBe(true);
  }
  expect(global.performance.now).toBe(originalNow);
});
