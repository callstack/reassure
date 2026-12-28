import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { configure, resetToDefaults } from '../config';
import { writeTestStats } from '../output';
import type { MeasureResults } from '../types';

const stats: MeasureResults = {
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  runs: 1,
  meanDuration: 10,
  stdevDuration: 0,
  durations: [10],
  warmupDurations: [],
  meanCount: 1,
  stdevCount: 0,
  counts: [1],
};

let outputFile: string;

beforeEach(() => {
  outputFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'reassure-')), 'output.perf');
});

afterEach(() => {
  jest.restoreAllMocks();
  resetToDefaults();
  delete process.env.REASSURE_OUTPUT_FILE;
});

function readLine(file = outputFile) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

test('writeTestStats writes the test file path relative to the working directory', async () => {
  await writeTestStats(stats, 'render', outputFile);

  expect(readLine()).toMatchObject({
    name: 'writeTestStats writes the test file path relative to the working directory',
    type: 'render',
    testPath: path.relative(process.cwd(), __filename),
  });
});

test('writeTestStats leaves out the test file path when Jest does not provide one', async () => {
  jest.spyOn(expect, 'getState').mockReturnValue({ ...expect.getState(), testPath: undefined });

  await writeTestStats(stats, 'render', outputFile);

  expect(readLine()).not.toHaveProperty('testPath');
});

test('writeTestStats reads REASSURE_OUTPUT_FILE when writing, not when the module loads', async () => {
  process.env.REASSURE_OUTPUT_FILE = outputFile;

  await writeTestStats(stats, 'render');

  expect(readLine()).toMatchObject({ type: 'render' });
});

test('writeTestStats prefers the configured outputFile over REASSURE_OUTPUT_FILE', async () => {
  const configuredFile = path.join(path.dirname(outputFile), 'configured.perf');
  process.env.REASSURE_OUTPUT_FILE = outputFile;
  configure({ outputFile: configuredFile });

  await writeTestStats(stats, 'render');

  expect(readLine(configuredFile)).toMatchObject({ type: 'render' });
  expect(fs.existsSync(outputFile)).toBe(false);
});
