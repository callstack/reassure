import { compareResults, loadFile } from '../compare';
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

  it('should support entries without type', () => {
    const results = loadFile(`${__dirname}/default-type.perf`);

    const types = Object.entries(results.entries).map(([_, value]) => value.type);
    expect(types).toEqual(['render', 'render', 'function']);
  });
});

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

  it('should list only scenarios whose test file ran or no longer exists as removed', () => {
    // Given a baseline with scenarios from this (existing) test file, from a deleted test file and without testPath,
    // and a current run that only ran a different test file
    const existingFile = __filename;
    const deletedFile = `${__dirname}/deleted.perf-test.tsx`;
    const baseline = {
      entries: {
        'skipped file': entry('skipped file', existingFile),
        'deleted file': entry('deleted file', deletedFile),
        'legacy entry': entry('legacy entry'),
      },
    };
    const current = { entries: { 'other file': entry('other file', 'other.perf-test.tsx') } };

    // When comparing the results
    const result = compareResults(current, baseline);

    // Then the scenario from the existing but skipped file is not reported as removed
    expect(result.removed.map((item) => item.name)).toEqual(['deleted file', 'legacy entry']);
  });

  it('should list a scenario as removed when the current run ran its test file', () => {
    // Given a baseline scenario whose test file the current run also ran
    const baseline = { entries: { 'old scenario': entry('old scenario', __filename) } };
    const current = { entries: { 'new scenario': entry('new scenario', __filename) } };

    // When comparing the results
    const result = compareResults(current, baseline);

    // Then the scenario is reported as removed, because its file ran without it
    expect(result.removed.map((item) => item.name)).toEqual(['old scenario']);
  });
});
