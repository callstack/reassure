import * as fsSync from 'fs';
import * as logger from '@callstack/reassure-logger';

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
  MeasureType,
} from './types';
import { printToConsole } from './output/console';
import { writeToJson } from './output/json';
import { writeToMarkdown } from './output/markdown';
import { errors, warnings, logError, logWarning } from './utils/logs';
import { DuplicatedNamesError, parseHeader, parseMeasureEntries } from './utils/validate';
import { calculateEntryStability, calculateRunStability } from './utils/stability';
import { getEntryDuration } from './utils/format';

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
  let currentResults: MeasureResults;
  try {
    currentResults = loadFile(currentFile);
  } catch (error) {
    logParseError(currentFile, error);
    process.exit(1);
  }

  const hasBaselineFile = fsSync.existsSync(baselineFile);
  if (!hasBaselineFile) {
    logWarning(
      `Baseline results files "${baselineFile}" does not exists. This warning should be ignored only if you are bootstapping perf test setup, otherwise it indicates invalid setup.`
    );
  }

  let baselineResults: MeasureResults | null = null;
  if (hasBaselineFile) {
    try {
      baselineResults = loadFile(baselineFile);
    } catch (error) {
      logParseError(baselineFile, error);
      process.exit(1);
    }
  }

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

/**
 * Load performance file and parse it to `PerformanceRecord` object.
 */
export function loadFile(path: string): MeasureResults {
  const contents = fsSync.readFileSync(path, 'utf8');

  const lines = contents
    .split(/\r?\n/)
    .filter((line) => !!line.trim())
    .map((line) => JSON.parse(line));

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
  return testPath?.replace(/\\/g, '/');
}

/**
 * Compare results between baseline and current entries and categorize.
 */
export function compareResults(current: MeasureResults, baseline: MeasureResults | null): CompareResult {
  const currentMode = getMeasureModeDefaultingForOldFiles(current);
  const baselineMode = baseline ? getMeasureModeDefaultingForOldFiles(baseline) : undefined;
  // Durations in different modes are in different units (or absent), so a mismatch compares render counts only.
  const mode: MeasureMode =
    currentMode === 'render-count' || baselineMode === 'render-count' || (baselineMode && baselineMode !== currentMode)
      ? 'render-count'
      : currentMode;
  const isCountOnly = mode === 'render-count';

  const modeMismatchWarning =
    baselineMode && baselineMode !== currentMode
      ? `Baseline was measured in "${baselineMode}" mode, but current in "${currentMode}" mode. Only render counts are compared, durations and function measurements are not reported.`
      : undefined;
  if (modeMismatchWarning) {
    logger.warn(`🟡 ${modeMismatchWarning}`);
  }

  // Unique test scenario names
  const names = [...new Set([...Object.keys(current.entries), ...Object.keys(baseline?.entries || {})])];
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
      compared.push(buildCompareEntry(name, currentEntry, baselineEntry, mode));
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
        baseline: baseline
          ? calculateRunStability({
              ...baseline,
              entries: Object.fromEntries(Object.entries(baseline.entries).filter(([name]) => !skippedNames.has(name))),
            })
          : undefined,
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
function buildCompareEntry(
  name: string,
  current: MeasureEntry,
  baseline: MeasureEntry,
  mode: MeasureMode
): CompareEntry {
  if (mode === 'instruction-count') {
    return buildInstructionCountCompareEntry(name, current, baseline);
  }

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
 * Instruction counts repeat closely run to run, so a plain threshold on the lowest run replaces the z-test: the z-test
 * treats the baseline mean as exact and flags tiny differences between nearly identical runs.
 * Thresholds come from same-code runs on CI: render scenarios stay within ~1.3%, function scenarios within a few %.
 */
const INSTRUCTION_COUNT_SIGNIFICANT_THRESHOLD: Record<MeasureType, number> = {
  render: 0.02,
  function: 0.05,
  'async function': 0.05,
};

/** Smallest difference (in millions of instructions) treated as significant, so tiny scenarios do not flip. */
const INSTRUCTION_COUNT_MIN_SIGNIFICANT_DIFF = 0.1;

function buildInstructionCountCompareEntry(name: string, current: MeasureEntry, baseline: MeasureEntry): CompareEntry {
  const currentDuration = getEntryDuration(current, 'instruction-count');
  const baselineDuration = getEntryDuration(baseline, 'instruction-count');
  const durationDiff = currentDuration - baselineDuration;
  const relativeDurationDiff = durationDiff / baselineDuration;
  const countDiff = current.meanCount - baseline.meanCount;
  const relativeCountDiff = countDiff / baseline.meanCount;

  const isDurationDiffSignificant =
    Math.abs(relativeDurationDiff) >= INSTRUCTION_COUNT_SIGNIFICANT_THRESHOLD[current.type] &&
    Math.abs(durationDiff) >= INSTRUCTION_COUNT_MIN_SIGNIFICANT_DIFF;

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
  if (baselineStdev == 0) return 1000;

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
