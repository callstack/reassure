import * as fsSync from 'node:fs';
import * as logger from '@callstack/reassure-logger';
import { printToConsole } from './output/console';
import { writeToJson } from './output/json';
import { writeToMarkdown } from './output/markdown';
import type {
  AddedEntry,
  RemovedEntry,
  SkippedEntry,
  CompareEntry,
  CompareResult,
  MeasureResults,
  MeasureEntry,
  MeasureHeader,
  MeasureMode,
} from './types';
import { errors, warnings, logError, logWarning } from './utils/logs';
import { calculateEntryStability, calculateRunStability } from './utils/stability';
import { DuplicatedNamesError, parseHeader, parseMeasureEntries } from './utils/validate';

/**
 * Probability threshold for considering given difference significant.
 */
const PROBABILITY_CONSIDERED_SIGNIFICANT = 0.02;

/**
 * Duration threshold (in %) for treating given difference as significant.
 * This is additional filter, in addition to probability threshold above.
 */
const MIN_SIGNIFICANT_PERCENT_DURATION_THRESHOLD = 0.05; // 5%

/**
 * Threshold for considering render or execution count change as significant. This implies inclusion
 * of scenario results in Count Changed output section.
 */
const COUNT_DIFF_THRESHOLD = 0.5;

type CompareOptions = {
  baselineFile?: string;
  currentFile?: string;
  outputFile?: string;
  outputFormat?: string;
};

/**
 * Main routine.
 *
 * Responsible for loading baseline and current performance results and outputting data in various formats.
 */
export async function compare({
  baselineFile = '.reassure/baseline.perf',
  currentFile = '.reassure/current.perf',
  outputFile = '.reassure/output.json',
  outputFormat = 'all',
}: CompareOptions = {}) {
  const hasCurrentFile = fsSync.existsSync(currentFile);
  if (!hasCurrentFile) {
    logError(`Current results files "${currentFile}" does not exists. Check your setup.`);
    process.exit(1);
  }
  const currentResults = loadFileOrExit(currentFile);

  const hasBaselineFile = fsSync.existsSync(baselineFile);
  if (!hasBaselineFile) {
    logWarning(
      `Baseline results files "${baselineFile}" does not exists. This warning should be ignored only if you are bootstapping perf test setup, otherwise it indicates invalid setup.`
    );
  }

  const baselineResults = hasBaselineFile ? loadFileOrExit(baselineFile) : null;

  const output = compareResults(currentResults, baselineResults);

  if (outputFormat === 'console' || outputFormat === 'all') {
    printToConsole(output);
  }
  if (outputFormat === 'json' || outputFormat === 'all') {
    await writeToJson(outputFile, output);
  }
  if (outputFormat === 'markdown' || outputFormat === 'all') {
    await writeToMarkdown('.reassure/output.md', output);
  }
}

function loadFileOrExit(path: string): MeasureResults {
  try {
    return loadFile(path);
  } catch (error) {
    logParseError(path, error);
    process.exit(1);
  }
}

function logParseError(path: string, error: unknown) {
  if (error instanceof DuplicatedNamesError) {
    logError(`Error while parsing file: ${path}\n${error.message}`);
  } else {
    logError(`Error while parsing file: ${path}`, error);
  }
}

export function validateResultsFile(path: string): void {
  loadFile(path);
}

type UnvalidatedLine = { metadata?: unknown };

/**
 * Load performance file and parse it to `PerformanceRecord` object.
 */
export function loadFile(path: string): MeasureResults {
  const contents = fsSync.readFileSync(path, 'utf8');

  const lines = contents
    .split(/\r?\n/)
    .filter((line) => !!line.trim())
    // oxlint-disable-next-line typescript/no-unsafe-return -- the schemas validate each line in parseHeader and parseMeasureEntries
    .map((line): UnvalidatedLine => JSON.parse(line));

  let header: MeasureHeader | null = null;

  const hasHeader = lines[0].metadata !== undefined;
  if (hasHeader) {
    header = parseHeader(lines[0]);
  }
  const entries = parseMeasureEntries(hasHeader ? lines.slice(1) : lines);

  const keyedEntries: Record<string, MeasureEntry> = {};
  entries.forEach((entry) => {
    keyedEntries[entry.name] = entry;
  });

  return {
    metadata: header?.metadata,
    entries: keyedEntries,
  };
}

/** Test paths are written with the OS separator, so runs from different OSes need normalizing before comparison. */
function normalizeTestPath(testPath: string | undefined): string | undefined {
  return testPath?.replaceAll('\\', '/');
}

/**
 * Compare results between baseline and current entries and categorize.
 */
export function compareResults(current: MeasureResults, baseline: MeasureResults | null): CompareResult {
  const currentMode = getMeasureModeDefaultingForOldFiles(current);
  const baselineMode = baseline ? getMeasureModeDefaultingForOldFiles(baseline) : undefined;
  const mode: MeasureMode =
    currentMode === 'render-count' || baselineMode === 'render-count' ? 'render-count' : 'default';
  const isCountOnly = mode === 'render-count';

  const modeMismatchWarning = getModeMismatchWarning(currentMode, baselineMode);
  if (modeMismatchWarning) {
    logger.warn(`🟡 ${modeMismatchWarning}`);
  }

  // Unique test scenario names
  const names = [...new Set([...Object.keys(current.entries), ...Object.keys(baseline?.entries ?? {})])];
  const compared: CompareEntry[] = [];
  const added: AddedEntry[] = [];
  const removed: RemovedEntry[] = [];
  const skipped: SkippedEntry[] = [];
  const currentTestPaths = new Set(Object.values(current.entries).map((entry) => normalizeTestPath(entry.testPath)));
  const hasCurrentTestPaths = [...currentTestPaths].some(Boolean);

  names.forEach((name) => {
    const currentEntry = current.entries[name];
    const baselineEntry = baseline?.entries[name];

    if (currentEntry && baselineEntry) {
      compared.push(buildCompareEntry(name, currentEntry, baselineEntry));
    } else if (currentEntry) {
      added.push({
        name,
        type: currentEntry.type,
        current: currentEntry,
        stability: calculateEntryStability(currentEntry),
      });
    } else if (baselineEntry) {
      const entry: RemovedEntry | SkippedEntry = {
        name,
        type: baselineEntry.type,
        baseline: baselineEntry,
        stability: calculateEntryStability(undefined, baselineEntry),
      };

      const baselineTestPath = normalizeTestPath(baselineEntry.testPath);
      const isSkipped =
        hasCurrentTestPaths &&
        !!baselineTestPath &&
        !currentTestPaths.has(baselineTestPath) &&
        fsSync.existsSync(baselineTestPath);

      (isSkipped ? skipped : removed).push(entry);
    }
  });

  if (isCountOnly) {
    excludeFunctionEntriesSkippedInRenderCountMode(added);
    excludeFunctionEntriesSkippedInRenderCountMode(removed);
  }

  const withCurrent = [...compared, ...added];

  const significant = isCountOnly
    ? []
    : compared.filter((item) => item.isDurationDiffSignificant).sort((a, b) => b.durationDiff - a.durationDiff);
  const meaningless = isCountOnly
    ? []
    : compared.filter((item) => !item.isDurationDiffSignificant).sort((a, b) => a.name.localeCompare(b.name));
  const countChanged = compared
    .filter((item) => Math.abs(item.countDiff) > COUNT_DIFF_THRESHOLD)
    .sort((a, b) => b.countDiff - a.countDiff);
  const renderIssues = withCurrent.filter(
    (item) => item.current.issues?.initialUpdateCount || item.current.issues?.redundantUpdates?.length
  );
  added.sort((a, b) => a.name.localeCompare(b.name));
  removed.sort((a, b) => a.name.localeCompare(b.name));
  skipped.sort((a, b) => a.name.localeCompare(b.name));

  const skippedNames = new Set(skipped.map((entry) => entry.name));
  const stability = isCountOnly
    ? undefined
    : {
        current: calculateRunStability(current),
        baseline: baseline ? calculateRunStability(withoutEntries(baseline, skippedNames)) : undefined,
      };

  return {
    mode,
    metadata: { current: current.metadata, baseline: baseline?.metadata },
    errors,
    warnings: modeMismatchWarning ? [...warnings, modeMismatchWarning] : warnings,
    significant,
    meaningless,
    countChanged,
    renderIssues,
    added,
    removed,
    skipped,
    ...(stability ? { stability } : {}),
  };
}

function getModeMismatchWarning(currentMode: MeasureMode, baselineMode?: MeasureMode): string | undefined {
  if (!baselineMode || baselineMode === currentMode) return undefined;

  return `Baseline was measured in "${baselineMode}" mode, but current in "${currentMode}" mode. Only render counts are compared, durations and function measurements are not reported.`;
}

function withoutEntries(results: MeasureResults, excludedNames: Set<string>): MeasureResults {
  return {
    ...results,
    entries: Object.fromEntries(Object.entries(results.entries).filter(([name]) => !excludedNames.has(name))),
  };
}

function getMeasureModeDefaultingForOldFiles(results: MeasureResults): MeasureMode {
  return results.metadata?.mode ?? 'default';
}

function excludeFunctionEntriesSkippedInRenderCountMode(entries: Array<AddedEntry | RemovedEntry>) {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    if (entries[index].type !== 'render') {
      entries.splice(index, 1);
    }
  }
}

/**
 * Establish statistical significance of render/execution duration difference build compare entry.
 */
function buildCompareEntry(name: string, current: MeasureEntry, baseline: MeasureEntry): CompareEntry {
  const durationDiff = current.meanDuration - baseline.meanDuration;
  const relativeDurationDiff = durationDiff / baseline.meanDuration;
  const countDiff = current.meanCount - baseline.meanCount;
  const relativeCountDiff = countDiff / baseline.meanCount;

  const z = computeZ(baseline.meanDuration, baseline.stdevDuration, current.meanDuration, current.durations.length);
  const prob = computeProbability(z);

  const isDurationDiffSignificant =
    prob < PROBABILITY_CONSIDERED_SIGNIFICANT &&
    Math.abs(relativeDurationDiff) >= MIN_SIGNIFICANT_PERCENT_DURATION_THRESHOLD;

  return {
    name,
    type: current.type,
    baseline,
    current,
    stability: calculateEntryStability(current, baseline),
    durationDiff,
    relativeDurationDiff,
    isDurationDiffSignificant,
    countDiff,
    relativeCountDiff,
  };
}

/**
 * Calculate z-score for given baseline and current performance results.
 *
 * Based on :: https://github.com/v8/v8/blob/master/test/benchmarks/csuite/compare-baseline.py
 */
function computeZ(baselineMean: number, baselineStdev: number, currentMean: number, currentRuns: number) {
  if (baselineStdev === 0) return 1000;

  return Math.abs((currentMean - baselineMean) / (baselineStdev / Math.sqrt(currentRuns)));
}

/**
 * Compute statisticial hyphotesis probability based on z-score.
 *
 * Based on :: https://github.com/v8/v8/blob/master/test/benchmarks/csuite/compare-baseline.py
 */
function computeProbability(z: number) {
  // p 0.005: two sided < 0.01
  if (z > 2.575_829) return 0;

  // p 0.010
  if (z > 2.326_348) return 0.01;

  // p 0.015
  if (z > 2.170_091) return 0.02;

  // p 0.020
  if (z > 2.053_749) return 0.03;

  // p 0.025: two sided < 0.05
  if (z > 1.959_964) return 0.04;

  // p 0.030
  if (z > 1.880_793) return 0.05;

  // p 0.035
  if (z > 1.811_91) return 0.06;

  // p 0.040
  if (z > 1.750_686) return 0.07;

  // p 0.045
  if (z > 1.695_397) return 0.08;

  // p 0.050: two sided < 0.10
  if (z > 1.644_853) return 0.09;

  // p 0.100: two sided < 0.20
  if (z > 1.281_551) return 0.1;

  // two sided p >= 0.20
  return 0.2;
}
