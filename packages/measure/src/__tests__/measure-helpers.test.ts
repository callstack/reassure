import { processRunResults } from '../measure-helpers';

test('processRunResults calculates correct means and stdevs', () => {
  const input = [
    { duration: 10, count: 2 },
    { duration: 12, count: 2 },
    { duration: 14, count: 2 },
  ];

  expect(processRunResults(input, { warmupRuns: 0 })).toMatchInlineSnapshot(`
    {
      "counts": [
        2,
        2,
        2,
      ],
      "durations": [
        10,
        12,
        14,
      ],
      "meanCount": 2,
      "meanDuration": 12,
      "outlierDurations": undefined,
      "runs": 3,
      "stdevCount": 0,
      "stdevDuration": 2,
      "warmupDurations": [],
    }
  `);
});

test('processRunResults applies warmupRuns option', () => {
  const input = [
    { duration: 23, count: 1 },
    { duration: 20, count: 5 },
    { duration: 24, count: 5 },
    { duration: 22, count: 5 },
  ];

  expect(processRunResults(input, { warmupRuns: 1 })).toMatchInlineSnapshot(`
    {
      "counts": [
        5,
        5,
        5,
      ],
      "durations": [
        20,
        24,
        22,
      ],
      "meanCount": 5,
      "meanDuration": 22,
      "outlierDurations": undefined,
      "runs": 3,
      "stdevCount": 0,
      "stdevDuration": 2,
      "warmupDurations": [
        23,
      ],
    }
  `);
});

test('processRunResults keeps the deprecated `runs` field as the number of all runs, including outliers', () => {
  const input = [100, 105, 98, 1000, 102].map((duration) => ({ duration, count: 1 }));

  const results = processRunResults(input, { warmupRuns: 0, removeOutliers: true });

  // oxlint-disable-next-line typescript/no-deprecated -- checks that the field still works until it is removed
  expect(results.runs).toBe(5);
  expect(results.counts).toHaveLength(5);
  expect(results.durations).toHaveLength(4);
  expect(results.outlierDurations).toEqual([1000]);
});
