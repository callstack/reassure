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
  MeasureMetadata,
  MeasureMode,
  MeasureType,
} from './types';
import { getEntryDuration } from './utils/format';
import { errors, warnings, logError, logWarning } from './utils/logs';
import { computeProbability, computeZScore } from './utils/significance';
import { calculateEntryStability, calculateRunStability } from './utils/stability';
import { DuplicatedNamesError, parseHeader, parseMeasureEntries } from './utils/validate';

const PROBABILITY_CONSIDERED_SIGNIFICANT = 0.02;
const MIN_SIGNIFICANT_RELATIVE_DURATION_DIFF = 0.05;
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

// External fact: test paths use the separator of the operating system on which the tests ran.
function toPosixTestPath(testPath: string | undefined): string | undefined {
  return testPath?.replaceAll('\\', '/');
}

export function compareResults(current: MeasureResults, baseline: MeasureResults | null): CompareResult {
  const currentMode = getMeasureModeDefaultingForOldFiles(current);
  const mismatchWarning = baseline ? getMismatchWarning(current, baseline) : undefined;
  const mode: MeasureMode = mismatchWarning ? 'render-count' : currentMode;
  const isCountOnly = mode === 'render-count';

  const comparisonWarnings = [
    mismatchWarning ?? getNodeVersionWarning(mode, current.metadata, baseline?.metadata),
  ].filter((warning) => warning !== undefined);
  comparisonWarnings.forEach((warning) => logger.warn(`🟡 ${warning}`));

  const uniqueNames = [...new Set([...Object.keys(current.entries), ...Object.keys(baseline?.entries ?? {})])];
  const compared: CompareEntry[] = [];
  const added: AddedEntry[] = [];
  const removed: RemovedEntry[] = [];
  const skipped: SkippedEntry[] = [];
  const currentTestPaths = new Set(Object.values(current.entries).map((entry) => toPosixTestPath(entry.testPath)));
  const hasCurrentTestPaths = [...currentTestPaths].some(Boolean);

  uniqueNames.forEach((name) => {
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

      const baselineTestPath = toPosixTestPath(baselineEntry.testPath);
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
    warnings: [...warnings, ...comparisonWarnings],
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

function getMismatchWarning(current: MeasureResults, baseline: MeasureResults): string | undefined {
  return (
    getModeMismatchWarning(
      getMeasureModeDefaultingForOldFiles(current),
      getMeasureModeDefaultingForOldFiles(baseline)
    ) ?? getInstructionCounterMismatchWarning(current.metadata, baseline.metadata)
  );
}

function getModeMismatchWarning(currentMode: MeasureMode, baselineMode: MeasureMode): string | undefined {
  if (baselineMode === currentMode) return undefined;

  return `Baseline was measured in "${baselineMode}" mode, but current in "${currentMode}" mode. Only render counts are compared, durations and function measurements are not reported.`;
}

function getInstructionCounterMismatchWarning(
  current: MeasureMetadata | undefined,
  baseline: MeasureMetadata | undefined
): string | undefined {
  const currentCounter = current?.instructionCounter;
  const baselineCounter = baseline?.instructionCounter;
  if (!currentCounter || !baselineCounter || currentCounter === baselineCounter) return undefined;

  return `Baseline instructions were counted with "${baselineCounter}", but current with "${currentCounter}". Only render counts are compared, instruction counts and function measurements are not reported.`;
}

function getNodeVersionWarning(
  mode: MeasureMode,
  current: MeasureMetadata | undefined,
  baseline: MeasureMetadata | undefined
): string | undefined {
  const currentVersion = current?.nodeVersion;
  const baselineVersion = baseline?.nodeVersion;
  if (mode !== 'instruction-count' || !currentVersion || !baselineVersion || currentVersion === baselineVersion) {
    return undefined;
  }

  return `Baseline was measured with Node.js ${baselineVersion}, but current with Node.js ${currentVersion}. A different Node.js version can change instruction counts even when the code is the same.`;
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

  const z = computeZScore(
    baseline.meanDuration,
    baseline.stdevDuration,
    current.meanDuration,
    current.durations.length
  );
  const prob = computeProbability(z);

  const isDurationDiffSignificant =
    prob < PROBABILITY_CONSIDERED_SIGNIFICANT &&
    Math.abs(relativeDurationDiff) >= MIN_SIGNIFICANT_RELATIVE_DURATION_DIFF;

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

const INSTRUCTION_COUNT_SIGNIFICANT_THRESHOLD: Record<MeasureType, number> = {
  render: 0.02,
  function: 0.05,
  'async function': 0.05,
};

const MIN_SIGNIFICANT_DIFF_IN_MILLIONS_OF_INSTRUCTIONS = 0.1;

function buildInstructionCountCompareEntry(name: string, current: MeasureEntry, baseline: MeasureEntry): CompareEntry {
  const currentDuration = getEntryDuration(current, 'instruction-count');
  const baselineDuration = getEntryDuration(baseline, 'instruction-count');
  const durationDiff = currentDuration - baselineDuration;
  const relativeDurationDiff = durationDiff / baselineDuration;
  const countDiff = current.meanCount - baseline.meanCount;
  const relativeCountDiff = countDiff / baseline.meanCount;

  const isDurationDiffSignificant =
    Math.abs(relativeDurationDiff) >= INSTRUCTION_COUNT_SIGNIFICANT_THRESHOLD[current.type] &&
    Math.abs(durationDiff) >= MIN_SIGNIFICANT_DIFF_IN_MILLIONS_OF_INSTRUCTIONS;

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
