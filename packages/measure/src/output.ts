import * as fs from 'fs/promises';
import * as path from 'path';
import * as logger from '@callstack/reassure-logger';
import { getOutputFile, isRenderCountMode } from './config';
import type { MeasureResults, MeasureType } from './types';

export async function writeTestStats(
  stats: MeasureResults,
  type: MeasureType,
  outputFilePath: string = getOutputFile()
): Promise<void> {
  const { currentTestName: name, testPath } = expect.getState();
  const line =
    JSON.stringify({
      name,
      type,
      testPath: testPath ? path.relative(process.cwd(), testPath) : undefined,
      ...stats,
    }) + '\n';

  try {
    await fs.appendFile(outputFilePath, line);
  } catch (error) {
    logger.error(`Error writing ${outputFilePath}`, error);
    throw error;
  }
}

export async function clearTestStats(outputFilePath: string = getOutputFile()): Promise<void> {
  try {
    await fs.unlink(outputFilePath);
  } catch {
    logger.warn(`Cannot remove ${outputFilePath}. File doesn't exist or cannot be removed`);
  }
}

let hasShownFlagsOutput = false;

export function showFlagsOutputIfNeeded() {
  if (hasShownFlagsOutput) {
    return;
  }

  // Render count mode does not need GC to stabilize measurements.
  if (isRenderCountMode()) {
    return;
  }

  if (!global.gc) {
    logger.error(
      '❌ Measure code is running under incorrect Node.js configuration.\n' +
        'Performance test code should be run in Jest with certain Node.js flags to increase measurements stability.\n' +
        'Make sure you use the Reassure CLI and run it using "reassure" command.'
    );
  } else {
    logger.verbose('Measure code is running with correct Node.js configuration.');
  }

  hasShownFlagsOutput = true;
}

export function setHasShownFlagsOutput(value: boolean) {
  hasShownFlagsOutput = value;
}
