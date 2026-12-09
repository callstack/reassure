import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { writeTestStats } from '../output';
import type { MeasureResults } from '../types';

const stats: MeasureResults = {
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
});

function readLine() {
  return JSON.parse(fs.readFileSync(outputFile, 'utf8'));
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
