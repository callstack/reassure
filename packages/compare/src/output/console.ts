import * as logger from '@callstack/reassure-logger';
import type {
  AddedEntry,
  CompareResult,
  CompareStability,
  CompareEntry,
  RemovedEntry,
  SkippedEntry,
  EntryStability,
  MeasureMode,
} from '../types';
import { countBy } from '../utils/array';
import {
  formatCount,
  formatDuration,
  formatMetadata,
  formatPercent,
  formatCountChange,
  formatDurationChange,
  formatScenarioCount,
  getEntryDuration,
  RENDER_COUNT_MODE_NOTE,
} from '../utils/format';
import type { MeasureMetadata } from '../types';

export function printToConsole(data: CompareResult) {
  // No need to log errors or warnings as these were be logged on the fly

  logger.log('❇️  Performance comparison results:');
  printMetadata('Current', data.metadata.current);
  printMetadata('Baseline', data.metadata.baseline);

  const isCountOnly = data.mode === 'render-count';
  if (isCountOnly) {
    logger.log(`\n${RENDER_COUNT_MODE_NOTE}`);
  } else {
    logger.log('\n➡️  Significant changes to duration');
    data.significant.forEach((entry) => printRegularLine(entry, data.mode));
    if (data.significant.length === 0) {
      logger.log(' - (none)');
    }

    logger.log('\n➡️  Meaningless changes to duration');
    data.meaningless.forEach((entry) => printRegularLine(entry, data.mode));
    if (data.meaningless.length === 0) {
      logger.log(' - (none)');
    }
  }

  logger.log('\n➡️  Render count changes');
  data.countChanged.forEach((entry) => (isCountOnly ? printCountLine(entry) : printRegularLine(entry, data.mode)));
  if (data.countChanged.length === 0) {
    logger.log(' - (none)');
  }

  logger.log('\n➡️  Render issues');
  data.renderIssues.forEach(printRenderIssuesLine);
  if (data.renderIssues.length === 0) {
    logger.log(' - (none)');
  }

  logger.log('\n➡️  Added scenarios');
  data.added.forEach((entry) => (isCountOnly ? printAddedCountLine(entry) : printAddedLine(entry, data.mode)));
  if (data.added.length === 0) {
    logger.log(' - (none)');
  }

  logger.log('\n➡️  Removed scenarios');
  data.removed.forEach((entry) => (isCountOnly ? printRemovedCountLine(entry) : printRemovedLine(entry, data.mode)));
  if (data.removed.length === 0) {
    logger.log(' - (none)');
  }

  if (data.skipped.length > 0) {
    logger.log(`\n➡️  Skipped scenarios (not measured in this run): ${data.skipped.length}`);
    printSkippedLines(data.skipped);
  }

  if (data.stability) {
    logger.log('\n➡️  Stability');
    printStability(data.stability);
  }

  logger.newLine();
}

function printMetadata(name: string, metadata?: MeasureMetadata) {
  logger.log(` - ${name}: ${formatMetadata(metadata)}`);
}

function printStability(stability: CompareStability) {
  const current = formatPercent(stability.current.weightedAverage);
  const baseline = stability.baseline ? `${formatPercent(stability.baseline.weightedAverage)} => ` : '';

  logger.log(` - Weighted Average: ${baseline}${current}`);
}

function printRegularLine(entry: CompareEntry, mode: MeasureMode) {
  logger.log(
    ` - ${entry.name} [${entry.type}]: ${formatDurationChange(entry, mode)} | ${formatCountChange(
      entry.current.meanCount,
      entry.baseline.meanCount
    )} | stability ${formatEntryStability(entry.stability)}`
  );
}

function printCountLine(entry: CompareEntry) {
  logger.log(
    ` - ${entry.name} [${entry.type}]: ${formatCountChange(entry.current.meanCount, entry.baseline.meanCount)}`
  );
}

function printAddedCountLine(entry: AddedEntry) {
  logger.log(` - ${entry.name} [${entry.type}]: ${formatCount(entry.current.meanCount)}`);
}

function printRemovedCountLine(entry: RemovedEntry) {
  logger.log(` - ${entry.name} [${entry.type}]: ${formatCount(entry.baseline.meanCount)}`);
}

function printRenderIssuesLine(entry: CompareEntry | AddedEntry) {
  const issues = [];

  const initialUpdateCount = entry.current.issues?.initialUpdateCount;
  if (initialUpdateCount) {
    issues.push(formatInitialUpdates(initialUpdateCount));
  }

  const redundantUpdates = entry.current.issues?.redundantUpdates;
  if (redundantUpdates?.length) {
    issues.push(formatRedundantUpdates(redundantUpdates));
  }

  logger.log(` - ${entry.name}: ${issues.join(' | ')}`);
}

function printAddedLine(entry: AddedEntry, mode: MeasureMode) {
  const { current } = entry;
  logger.log(
    ` - ${entry.name} [${entry.type}]: ${formatDuration(getEntryDuration(current, mode), mode)} | ${formatCount(
      current.meanCount
    )} | stability ${formatEntryStability(entry.stability)}`
  );
}

function printRemovedLine(entry: RemovedEntry, mode: MeasureMode) {
  const { baseline } = entry;
  logger.log(
    ` - ${entry.name} [${entry.type}]: ${formatDuration(getEntryDuration(baseline, mode), mode)} | ${formatCount(
      baseline.meanCount
    )} | stability ${formatEntryStability(entry.stability)}`
  );
}

function printSkippedLines(entries: SkippedEntry[]) {
  countBy(entries, (entry) => entry.baseline.testPath ?? '').forEach(([testPath, count]) => {
    logger.log(` - ${testPath}: ${formatScenarioCount(count)}`);
  });
}

function formatEntryStability(stability: EntryStability) {
  if (stability.baseline != null && stability.current != null) {
    return `${formatPercent(stability.baseline)} → ${formatPercent(stability.current)}`;
  }

  if (stability.current != null) return formatPercent(stability.current);
  if (stability.baseline != null) return formatPercent(stability.baseline);

  return '?';
}

function formatInitialUpdates(count: number) {
  if (count === 0) return '-';
  if (count === 1) return '1 initial update 🔴';

  return `${count} initial updates 🔴`;
}

function formatRedundantUpdates(redundantUpdates: number[]) {
  if (redundantUpdates.length === 0) return '-';
  if (redundantUpdates.length === 1) return `1 redundant update (${redundantUpdates.join(', ')}) 🔴`;

  return `${redundantUpdates.length} redundant updates (${redundantUpdates.join(', ')}) 🔴`;
}
