import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { compareResults, loadFile } from '../compare';
import type { MeasureEntry } from '../types';
import { DuplicatedNamesError } from '../utils/validate';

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

  it('should read the mode from the header', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reassure-compare-'));
    const file = path.join(dir, 'current.perf');
    const entryLine = JSON.stringify({
      name: 'a',
      runs: 1,
      meanDuration: 1,
      stdevDuration: 0,
      durations: [1],
      meanCount: 1,
      stdevCount: 0,
      counts: [1],
    });

    fs.writeFileSync(file, `${JSON.stringify({ metadata: { mode: 'render-count' } })}\n${entryLine}\n`);
    expect(loadFile(file).metadata?.mode).toBe('render-count');

    fs.writeFileSync(file, `${JSON.stringify({ metadata: { mode: 'invalid' } })}\n${entryLine}\n`);
    expect(() => loadFile(file)).toThrow();

    fs.writeFileSync(file, `${JSON.stringify({ metadata: {} })}\n${entryLine}\n`);
    expect(loadFile(file).metadata?.mode).toBeUndefined();
  });

  it('should support entries without type', () => {
    const results = loadFile(`${__dirname}/default-type.perf`);

    const types = Object.entries(results.entries).map(([_, value]) => value.type);
    expect(types).toEqual(['render', 'render', 'function']);
  });
});

function getThrownError(callback: () => void): Error {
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
    const windowsPath = posixPath.replaceAll('/', '\\');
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
    expect(result.stability?.baseline?.weightedAverage).toBe(0);
  });
});

describe('compareResults modes', () => {
  const entry = (name: string, overrides: Partial<MeasureEntry> = {}): MeasureEntry => ({
    name,
    type: 'render',
    runs: 3,
    meanDuration: 10,
    stdevDuration: 0,
    durations: [10, 10, 10],
    meanCount: 1,
    stdevCount: 0,
    counts: [1, 1, 1],
    ...overrides,
  });

  const entries = (list: MeasureEntry[]) => Object.fromEntries(list.map((item) => [item.name, item]));

  const defaultCurrent = (mode?: 'default' | 'render-count') => ({
    metadata: mode ? { mode } : {},
    entries: entries([
      entry('same', { meanDuration: 100, durations: [100, 100, 100] }),
      entry('counted', { meanCount: 3 }),
    ]),
  });
  const defaultBaseline = (mode?: 'default' | 'render-count') => ({
    metadata: mode ? { mode } : {},
    entries: entries([entry('same', { stdevDuration: 1 }), entry('counted')]),
  });

  it('should use default output and report mode "default" for files without mode', () => {
    const result = compareResults(defaultCurrent(), defaultBaseline());

    expect(result.mode).toBe('default');
    expect(result.significant.map((item) => item.name)).toEqual(['same']);
    expect(result.meaningless.map((item) => item.name)).toEqual(['counted']);
    expect(result.stability).toBeDefined();
    expect(result.warnings).not.toContainEqual(expect.stringContaining('mode'));
  });

  it('should use default output for explicit default mode on both sides', () => {
    const result = compareResults(defaultCurrent('default'), defaultBaseline('default'));

    expect(result.mode).toBe('default');
    expect(result.significant).toHaveLength(1);
    expect(result.stability).toBeDefined();
  });

  it('should use count-only output when both files are render count', () => {
    const result = compareResults(defaultCurrent('render-count'), defaultBaseline('render-count'));

    expect(result.mode).toBe('render-count');
    expect(result.significant).toEqual([]);
    expect(result.meaningless).toEqual([]);
    expect(result).not.toHaveProperty('stability');
    expect(result.countChanged.map((item) => item.name)).toEqual(['counted']);
  });

  it.each([
    ['current', 'render-count', 'default'],
    ['baseline', 'default', 'render-count'],
  ] as const)('should use count-only output when only %s is render count', (_, currentMode, baselineMode) => {
    const result = compareResults(defaultCurrent(currentMode), defaultBaseline(baselineMode));

    expect(result.mode).toBe('render-count');
    expect(result.significant).toEqual([]);
    expect(result.meaningless).toEqual([]);
    expect(result).not.toHaveProperty('stability');
    expect(result.countChanged.map((item) => item.name)).toEqual(['counted']);
  });

  it('should add one warning for mixed modes and exclude function entries from added and removed', () => {
    const current = {
      metadata: { mode: 'render-count' as const },
      entries: entries([entry('render new'), entry('kept')]),
    };
    const baseline = {
      metadata: { mode: 'default' as const },
      entries: entries([
        entry('kept'),
        entry('fn old', { type: 'function' }),
        entry('async fn old', { type: 'async function' }),
        entry('render old'),
      ]),
    };

    const result = compareResults(current, baseline);
    compareResults(current, baseline);

    expect(result.warnings.filter((warning) => warning.includes('mode'))).toHaveLength(1);
    expect(result.added.map((item) => item.name)).toEqual(['render new']);
    expect(result.removed.map((item) => item.name)).toEqual(['render old']);
  });

  it('should keep function entries in added and removed in default mode', () => {
    const current = { entries: entries([entry('fn new', { type: 'function' })]) };
    const baseline = { entries: entries([entry('fn old', { type: 'function' })]) };

    const result = compareResults(current, baseline);

    expect(result.added.map((item) => item.name)).toEqual(['fn new']);
    expect(result.removed.map((item) => item.name)).toEqual(['fn old']);
  });

  it('should keep render issues in count-only output', () => {
    const current = {
      metadata: { mode: 'render-count' as const },
      entries: entries([entry('issues', { issues: { initialUpdateCount: 1, redundantUpdates: [] } })]),
    };

    const result = compareResults(current, null);

    expect(result.renderIssues.map((item) => item.name)).toEqual(['issues']);
    expect(result.added.map((item) => item.name)).toEqual(['issues']);
  });

  it('should put mode first in JSON output keys', () => {
    expect(Object.keys(compareResults(defaultCurrent(), defaultBaseline()))[0]).toBe('mode');
  });
});

describe('compareResults instruction-count mode', () => {
  const instructionEntry = (
    name: string,
    durations: number[],
    type: MeasureEntry['type'] = 'render'
  ): MeasureEntry => ({
    name,
    type,
    runs: durations.length,
    meanDuration: durations.reduce((sum, value) => sum + value, 0) / durations.length,
    stdevDuration: 0,
    durations,
    meanCount: 1,
    stdevCount: 0,
    counts: durations.map(() => 1),
  });

  const results = (list: MeasureEntry[]) => ({
    metadata: { mode: 'instruction-count' as const },
    entries: Object.fromEntries(list.map((item) => [item.name, item])),
  });

  it('should flag a render change of 2% or more on the lowest run', () => {
    const baseline = results([
      instructionEntry('render +2.5%', [100, 100, 100]),
      instructionEntry('render +1%', [50, 50, 50]),
    ]);
    const current = results([
      instructionEntry('render +2.5%', [102.5, 102.5, 102.5]),
      instructionEntry('render +1%', [50.5, 50.5, 50.5]),
    ]);

    const result = compareResults(current, baseline);

    expect(result.mode).toBe('instruction-count');
    expect(result.significant.map((item) => item.name)).toEqual(['render +2.5%']);
    expect(result.meaningless.map((item) => item.name)).toEqual(['render +1%']);
  });

  it('should need 5% for function scenarios', () => {
    const baseline = results([
      instructionEntry('fn +4%', [100, 100, 100], 'function'),
      instructionEntry('fn +6%', [100, 100, 100], 'function'),
    ]);
    const current = results([
      instructionEntry('fn +4%', [104, 104, 104], 'function'),
      instructionEntry('fn +6%', [106, 106, 106], 'function'),
    ]);

    const result = compareResults(current, baseline);

    expect(result.significant.map((item) => item.name)).toEqual(['fn +6%']);
  });

  it('should compare the lowest run, so runs with extra work do not move the result', () => {
    const baseline = results([instructionEntry('two levels', [100, 100, 103, 103, 103])]);
    const current = results([instructionEntry('two levels', [100, 100, 100, 103, 103])]);

    const result = compareResults(current, baseline);

    expect(result.significant).toEqual([]);
    expect(result.meaningless[0].relativeDurationDiff).toBe(0);
  });

  it('should ignore relative changes of tiny scenarios below 0.1 M instructions', () => {
    const baseline = results([instructionEntry('tiny', [0.03, 0.03, 0.03])]);
    const current = results([instructionEntry('tiny', [0.06, 0.06, 0.06])]);

    expect(compareResults(current, baseline).significant).toEqual([]);
  });

  it('should compare only render counts when the sides used different instruction counters', () => {
    const measuredWith = (instructionCounter: string, instructions: number) => ({
      metadata: { mode: 'instruction-count' as const, instructionCounter },
      entries: results([instructionEntry('render', [instructions])]).entries,
    });

    const result = compareResults(measuredWith('counter-a', 100), measuredWith('counter-b', 10));

    expect(result.mode).toBe('render-count');
    expect(result.significant).toEqual([]);
    expect(result.warnings).toContainEqual(expect.stringContaining('"counter-b"'));

    expect(compareResults(measuredWith('counter-a', 100), measuredWith('counter-a', 10)).mode).toBe(
      'instruction-count'
    );
  });

  it('should warn about different Node.js versions, but still compare instruction counts', () => {
    const measuredWith = (nodeVersion: string, instructions: number) => ({
      metadata: { mode: 'instruction-count' as const, instructionCounter: 'counter', nodeVersion },
      entries: results([instructionEntry('render', [instructions])]).entries,
    });

    const result = compareResults(measuredWith('24.1.0', 110), measuredWith('22.1.0', 100));

    expect(result.mode).toBe('instruction-count');
    expect(result.significant.map((item) => item.name)).toEqual(['render']);
    expect(result.warnings).toContainEqual(expect.stringContaining('Node.js 22.1.0'));
    expect(compareResults(measuredWith('24.1.0', 110), measuredWith('24.1.0', 100)).warnings).not.toContainEqual(
      expect.stringContaining('Node.js')
    );
  });

  it('should compare only render counts when one side was measured in time', () => {
    const baseline = {
      metadata: { mode: 'default' as const },
      entries: results([instructionEntry('render', [10, 10, 10])]).entries,
    };
    const current = results([instructionEntry('render', [100, 100, 100])]);

    const result = compareResults(current, baseline);

    expect(result.mode).toBe('render-count');
    expect(result.significant).toEqual([]);
    expect(result.warnings).toContainEqual(expect.stringContaining('"default" mode'));
  });
});
