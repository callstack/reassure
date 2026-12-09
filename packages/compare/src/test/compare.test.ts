import * as path from 'path';
import { compareResults, loadFile } from '../compare';
import { DuplicatedNamesError } from '../utils/validate';
import type { MeasureEntry } from '../types';

describe('loadFile', () => {
  it('should load results file with header', () => {
    const results = loadFile(`${__dirname}/valid-header.perf`);

    expect(results.metadata).toEqual({
      branch: 'feat/perf-file-validation',
      commitHash: '991427a413b1ff05497a881287c9ddcba7b8de54',
    });

    const entries = Object.keys(results.entries);
    expect(entries).toHaveLength(5);
    expect(entries).toEqual([
      'Other Component 10',
      'Other Component 10 legacy scenario',
      'Other Component 20',
      'Async Component',
      'fib 30',
    ]);
    expect(results).toMatchSnapshot();
  });

  it('should load results file without header', () => {
    const results = loadFile(`${__dirname}/valid-no-header.perf`);

    expect(results.metadata).toBeUndefined();

    const entries = Object.keys(results.entries);
    expect(entries).toHaveLength(5);
    expect(entries).toEqual([
      'Other Component 10',
      'Other Component 10 legacy scenario',
      'Other Component 20',
      'Async Component',
      'fib 30',
    ]);
    expect(results).toMatchSnapshot();
  });

  it('should fail for file with invalid JSON structure', () => {
    expect(() => loadFile(`${__dirname}/invalid-json.perf`)).toThrowErrorMatchingSnapshot();
  });

  it('should fail for file with invalid entry', () => {
    expect(() => loadFile(`${__dirname}/invalid-entry.perf`)).toThrowErrorMatchingSnapshot();
  });

  it('should fail with the duplicated names and their test files', () => {
    const error = getThrownError(() => loadFile(`${__dirname}/duplicated-names.perf`));

    expect(error).toBeInstanceOf(DuplicatedNamesError);
    expect(error.message).toMatchSnapshot();
  });

  it('should support entries without type', () => {
    const results = loadFile(`${__dirname}/default-type.perf`);

    const types = Object.entries(results.entries).map(([_, value]) => value.type);
    expect(types).toEqual(['render', 'render', 'function']);
  });
});

function getThrownError(callback: () => unknown): Error {
  try {
    callback();
  } catch (error) {
    return error as Error;
  }
  throw new Error('Expected callback to throw');
}

describe('compareResults', () => {
  const entry = (name: string, testPath?: string): MeasureEntry => ({
    name,
    testPath,
    type: 'render',
    runs: 1,
    meanDuration: 10,
    stdevDuration: 0,
    durations: [10],
    meanCount: 1,
    stdevCount: 0,
    counts: [1],
  });

  const baseline = {
    entries: {
      'skipped file': entry('skipped file', `${__dirname}/../compare.ts`),
      'deleted file': entry('deleted file', `${__dirname}/deleted.perf-test.tsx`),
      'ran file': entry('ran file', __filename),
      'no test path': entry('no test path'),
    },
  };

  it('should list scenarios from existing test files the current run skipped as skipped, not removed', () => {
    const current = { entries: { 'new scenario': entry('new scenario', __filename) } };

    const result = compareResults(current, baseline);

    expect(result.removed.map((item) => item.name)).toEqual(['deleted file', 'no test path', 'ran file']);
    expect(result.skipped.map((item) => item.name)).toEqual(['skipped file']);
  });

  it('should list every missing scenario as removed when the current run has no test paths', () => {
    const current = { entries: { 'new scenario': entry('new scenario') } };

    const result = compareResults(current, baseline);

    expect(result.removed.map((item) => item.name)).toEqual([
      'deleted file',
      'no test path',
      'ran file',
      'skipped file',
    ]);
    expect(result.skipped).toEqual([]);
  });

  it('should match test paths written with different path separators', () => {
    const posixPath = path.relative(process.cwd(), __filename).split(path.sep).join('/');
    const windowsPath = posixPath.replace(/\//g, '\\');
    const current = { entries: { 'ran file': entry('ran file', windowsPath) } };
    const baselineEntries = {
      'ran file': entry('ran file', posixPath),
      'removed file': entry('removed file', posixPath),
    };

    const result = compareResults(current, { entries: baselineEntries });

    expect(result.removed.map((item) => item.name)).toEqual(['removed file']);
    expect(result.skipped).toEqual([]);
  });

  it('should leave skipped scenarios out of baseline run stability', () => {
    const current = { entries: { 'ran file': entry('ran file', __filename) } };
    const unstableSkipped = { ...entry('skipped file', `${__dirname}/../compare.ts`), durations: [5, 15] };

    const result = compareResults(current, { entries: { ...baseline.entries, 'skipped file': unstableSkipped } });

    expect(result.skipped.map((item) => item.name)).toEqual(['skipped file']);
    expect(result.stability.baseline?.weightedAverage).toBe(0);
  });
});
