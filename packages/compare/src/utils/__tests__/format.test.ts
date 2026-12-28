import type { CompareEntry, MeasureEntry } from '../../types';
import {
  formatCountChange,
  formatCountDiff,
  formatDuration,
  formatDurationChange,
  formatDurationDiff,
  formatPercentChange,
  getEntryDuration,
} from '../format';

test(`formatCountChange`, () => {
  expect(formatCountChange(1, 2)).toMatchInlineSnapshot(`"2 → 1 (-1, -50.0%) 🟢"`);
  expect(formatCountChange(1, 1)).toMatchInlineSnapshot(`"1 → 1 "`);
  expect(formatCountChange(2, 1)).toMatchInlineSnapshot(`"1 → 2 (+1, +100.0%) 🔴"`);
  expect(formatCountChange(1.01, 2.0)).toMatchInlineSnapshot(`"2 → 1.01 (-0.99, -49.5%) 🟢"`);
  expect(formatCountChange(1.45, 2.05)).toMatchInlineSnapshot(`"2.05 → 1.45 (-0.60, -29.3%) 🟢"`);
});

test('formatCountDiff', () => {
  expect(formatCountDiff(2, 1)).toMatchInlineSnapshot('"+1"');
  expect(formatCountDiff(0, 1)).toMatchInlineSnapshot('"-1"');
  expect(formatCountDiff(2, 2)).toMatchInlineSnapshot('"±0"');

  expect(formatCountDiff(1.01, 2.23)).toMatchInlineSnapshot(`"-1.22"`);
  expect(formatCountDiff(0.01, 5.54)).toMatchInlineSnapshot(`"-5.53"`);
  expect(formatCountDiff(1.01, 1.01)).toMatchInlineSnapshot('"±0"');
});

describe('instruction-count durations', () => {
  const entry = (durations: number[]): MeasureEntry => ({
    name: 'scenario',
    type: 'function',
    runs: durations.length,
    meanDuration: durations.reduce((sum, value) => sum + value, 0) / durations.length,
    stdevDuration: 0,
    durations,
    meanCount: 1,
    stdevCount: 0,
    counts: durations.map(() => 1),
  });

  test('formats millions of instructions', () => {
    expect(formatDuration(12.345, 'instruction-count')).toBe('12.35 M instr');
    expect(formatDurationDiff(0, 'instruction-count')).toBe('0 M instr');
    expect(formatDuration(12.345)).toBe('12.3 ms');
  });

  test('marks a small significant change only in instruction-count mode', () => {
    const change: CompareEntry = {
      name: 'scenario',
      type: 'function',
      baseline: entry([100]),
      current: entry([103]),
      stability: {},
      durationDiff: 3,
      relativeDurationDiff: 0.03,
      isDurationDiffSignificant: true,
      countDiff: 0,
      relativeCountDiff: 0,
    };

    expect(formatDurationChange(change, 'instruction-count')).toContain('🔴');
    expect(formatDurationChange(change)).not.toContain('🔴');
  });

  test('uses the lowest run in instruction-count mode and the mean otherwise', () => {
    expect(getEntryDuration(entry([2, 1, 6]), 'instruction-count')).toBe(1);
    expect(getEntryDuration(entry([2, 1, 6]))).toBe(3);
  });
});

test('formatPercentChange shows two decimals in instruction-count mode', () => {
  expect(formatPercentChange(-0.0048, 'instruction-count')).toBe('-0.48%');
  expect(formatPercentChange(-0.0048)).toBe('±0.0%');
  expect(formatPercentChange(0.00004, 'instruction-count')).toBe('±0.00%');
});
