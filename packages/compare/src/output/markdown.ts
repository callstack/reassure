import * as fs from 'fs/promises';
import * as path from 'path';
import * as md from 'ts-markdown-builder';
import * as logger from '@callstack/reassure-logger';
import {
  formatCount,
  formatDuration,
  formatMetadata,
  formatPercent,
  formatCountChange,
  formatDurationChange,
  getEntryDuration,
  formatScenarioCount,
  RENDER_COUNT_MODE_NOTE,
} from '../utils/format';
import { countBy } from '../utils/array';
import { joinLines } from '../utils/markdown';
import type {
  AddedEntry,
  CompareEntry,
  CompareResult,
  CompareStability,
  RemovedEntry,
  SkippedEntry,
  MeasureEntry,
  RenderIssues,
  MeasureMode,
} from '../types';

const tableHeader = ['Name', 'Type', 'Duration', 'Count'];
const countOnlyTableHeader = ['Name', 'Type', 'Count'];

export async function writeToMarkdown(filePath: string, data: CompareResult) {
  try {
    const markdown = buildMarkdown(data);
    await writeToFile(filePath, markdown);
  } catch (error: any) {
    logger.error(error);
    throw error;
  }
}

async function writeToFile(filePath: string, content: string) {
  try {
    await fs.writeFile(filePath, content);

    logger.log(`✅  Written output markdown output file ${filePath}`);
    logger.log(`🔗 ${path.resolve(filePath)}\n`);
  } catch (error) {
    logger.error(`❌  Could not write markdown output file ${filePath}`);
    logger.error(`🔗 ${path.resolve(filePath)}`);
    logger.error('Error details:', error);
    throw error;
  }
}

function buildMarkdown(data: CompareResult) {
  const isCountOnly = data.mode === 'render-count';
  const tableOptions = { countOnly: isCountOnly, mode: data.mode };
  const durationTableOptions = { mode: data.mode };

  let doc = [
    md.heading('Performance Comparison Report', { level: 1 }),
    md.list([
      `${md.bold('Current')}: ${formatMetadata(data.metadata.current)}`,
      `${md.bold('Baseline')}: ${formatMetadata(data.metadata.baseline)}`,
    ]),
  ];

  if (isCountOnly) {
    doc = [...doc, md.italic(RENDER_COUNT_MODE_NOTE)];
  }

  if (data.errors?.length) {
    doc = [
      ...doc, //
      md.heading('Errors', { level: 2 }),
      md.list(data.errors.map((text) => `🛑 ${text}`)),
    ];
  }

  if (data.warnings?.length) {
    doc = [
      ...doc, //
      md.heading('Warnings', { level: 2 }),
      md.list(data.warnings.map((text) => `🟡 ${text}`)),
    ];
  }

  if (!isCountOnly) {
    doc = [
      ...doc,
      md.heading('Significant Changes To Duration', { level: 3 }),
      buildSummaryTable(data.significant, durationTableOptions),
      buildDetailsTable(data.significant, durationTableOptions),
      md.heading('Meaningless Changes To Duration', { level: 3 }),
      buildSummaryTable(data.meaningless, { ...durationTableOptions, open: false }),
      buildDetailsTable(data.meaningless, durationTableOptions),
    ];
  }

  // Skip renders counts if user only has function measurements
  const allEntries = [...data.significant, ...data.meaningless, ...data.added, ...data.removed];
  const hasRenderEntries = isCountOnly || allEntries.some((e) => e.type === 'render');
  if (hasRenderEntries) {
    doc = [
      ...doc,
      md.heading('Render Count Changes', { level: 3 }),
      buildSummaryTable(data.countChanged, tableOptions),
      buildDetailsTable(data.countChanged, tableOptions),
      md.heading('Render Issues', { level: 3 }),
      buildRenderIssuesTable(data.renderIssues),
    ];
  }

  doc = [
    ...doc,
    md.heading('Added Entries', { level: 3 }),
    buildSummaryTable(data.added, tableOptions),
    buildDetailsTable(data.added, tableOptions),
    md.heading('Removed Entries', { level: 3 }),
    buildSummaryTable(data.removed, tableOptions),
    buildDetailsTable(data.removed, tableOptions),
  ];

  if (data.skipped.length) {
    doc = [
      ...doc,
      md.heading(`Skipped Entries (${data.skipped.length})`, { level: 3 }),
      'Not measured in this run: the test file still exists, but the current run recorded no entries from it.',
      buildSkippedTable(data.skipped),
    ];
  }

  if (data.stability) {
    doc = [
      ...doc, //
      md.heading('Stability', { level: 3 }),
      buildStabilitySection(data.stability),
    ];
  }

  return md.joinBlocks(doc);
}

function buildStabilitySection(stability: CompareStability) {
  return md.table(
    ['Name', 'Baseline', 'Current'],
    [
      [
        'Weighted Average',
        stability.baseline ? formatPercent(stability.baseline.weightedAverage) : '-',
        formatPercent(stability.current.weightedAverage),
      ],
    ]
  );
}

function buildSkippedTable(entries: SkippedEntry[]) {
  const rows = countBy(entries, (entry) => entry.baseline.testPath ?? '').map(([testPath, count]) => [
    md.code(testPath),
    formatScenarioCount(count),
  ]);

  return md.disclosure('Show test files', md.table(['Test file', 'Scenarios'], rows), { open: false });
}

type TableOptions = { open?: boolean; countOnly?: boolean; mode?: MeasureMode };

function buildSummaryTable(entries: Array<CompareEntry | AddedEntry | RemovedEntry>, options?: TableOptions) {
  if (!entries.length) return md.italic('There are no entries');

  const open = options?.open ?? true;

  const rows = entries.map((entry) =>
    options?.countOnly
      ? [md.escape(entry.name), md.escape(entry.type), formatEntryCount(entry)]
      : [
          md.escape(entry.name),
          md.escape(entry.type),
          formatEntryDuration(entry, options?.mode),
          formatEntryCount(entry),
        ]
  );
  const tableContent = md.table(options?.countOnly ? countOnlyTableHeader : tableHeader, rows);
  return md.disclosure('Show entries', tableContent, { open });
}

function buildDetailsTable(entries: Array<CompareEntry | AddedEntry | RemovedEntry>, options?: TableOptions) {
  if (!entries.length) return '';

  const rows = entries.map((entry) =>
    options?.countOnly
      ? [md.escape(entry.name), md.escape(entry.type), buildCountDetailsEntry(entry)]
      : [
          md.escape(entry.name),
          md.escape(entry.type),
          buildDurationDetailsEntry(entry, options?.mode),
          buildCountDetailsEntry(entry),
        ]
  );

  return md.disclosure('Show details', md.table(options?.countOnly ? countOnlyTableHeader : tableHeader, rows));
}

function formatEntryDuration(entry: CompareEntry | AddedEntry | RemovedEntry, mode?: MeasureMode) {
  if (entry.baseline != null && entry.current != null) return formatDurationChange(entry, mode);
  if (entry.baseline != null) return formatDuration(getEntryDuration(entry.baseline, mode), mode);
  if (entry.current != null) return formatDuration(getEntryDuration(entry.current, mode), mode);
  return '';
}

function formatEntryCount(entry: CompareEntry | AddedEntry | RemovedEntry) {
  if (entry.baseline != null && entry.current != null)
    return formatCountChange(entry.current.meanCount, entry.baseline.meanCount);
  if (entry.baseline != null) return formatCount(entry.baseline.meanCount);
  if (entry.current != null) return formatCount(entry.current.meanCount);
  return '';
}

function buildDurationDetailsEntry(entry: CompareEntry | AddedEntry | RemovedEntry, mode?: MeasureMode) {
  return md.joinBlocks([
    entry.baseline != null ? buildDurationDetails('Baseline', entry.baseline, entry.stability.baseline, mode) : '',
    entry.current != null ? buildDurationDetails('Current', entry.current, entry.stability.current, mode) : '',
  ]);
}

function buildCountDetailsEntry(entry: CompareEntry | AddedEntry | RemovedEntry) {
  return md.joinBlocks([
    entry.baseline != null ? buildCountDetails('Baseline', entry.baseline) : '',
    entry.current != null ? buildCountDetails('Current', entry.current) : '',
  ]);
}

function buildDurationDetails(title: string, entry: MeasureEntry, stability?: number, mode?: MeasureMode) {
  const relativeStdev = entry.stdevDuration / entry.meanDuration;

  return joinLines([
    md.bold(title),
    mode === 'instruction-count' ? `Lowest run: ${formatDuration(getEntryDuration(entry, mode), mode)}` : '',
    `Mean: ${formatDuration(entry.meanDuration, mode)}`,
    `Stdev: ${formatDuration(entry.stdevDuration, mode)} (${formatPercent(relativeStdev)})`,
    entry.durations ? `Runs: ${formatRunDurations(entry.durations)}` : '',
    entry.warmupDurations ? `Warmup runs: ${formatRunDurations(entry.warmupDurations)}` : '',
    entry.outlierDurations ? `Removed outliers: ${formatRunDurations(entry.outlierDurations)}` : '',
    stability != null ? `Stability: ${formatPercent(stability)}` : '',
  ]);
}

function buildCountDetails(title: string, entry: MeasureEntry) {
  const relativeStdev = entry.stdevCount / entry.meanCount;

  return joinLines([
    md.bold(title),
    `Mean: ${formatCount(entry.meanCount)}`,
    `Stdev: ${formatCount(entry.stdevCount)} (${formatPercent(relativeStdev)})`,
    entry.counts ? `Runs: ${entry.counts.map(formatCount).join(' ')}` : '',
    buildRenderIssuesList(entry.issues),
  ]);
}

function formatRunDurations(values: number[]) {
  if (values.length === 0) return '(none)';

  return values.map((v) => `${v.toFixed(1)}`).join(' ');
}

function buildRenderIssuesTable(entries: Array<CompareEntry | AddedEntry>) {
  if (!entries.length) return md.italic('There are no entries');

  const tableHeader = ['Name', 'Initial Updates', 'Redundant Updates'];
  const rows = entries.map((entry) => [
    md.escape(entry.name),
    formatInitialUpdates(entry.current.issues?.initialUpdateCount),
    formatRedundantUpdates(entry.current.issues?.redundantUpdates),
  ]);

  return md.table(tableHeader, rows);
}

function buildRenderIssuesList(issues: RenderIssues | undefined) {
  if (issues == null) return '';

  const output = ['Render issues:'];
  if (issues?.initialUpdateCount) {
    output.push(`- Initial updates: ${formatInitialUpdates(issues.initialUpdateCount, false)}`);
  }
  if (issues?.redundantUpdates?.length) {
    output.push(`- Redundant updates: ${formatRedundantUpdates(issues.redundantUpdates, false)}`);
  }

  return output.join('\n');
}

function formatInitialUpdates(count: number | undefined, showSymbol: boolean = true) {
  if (count == null) return '?';
  if (count === 0) return '-';

  return `${count}${showSymbol ? ' 🔴' : ''}`;
}

function formatRedundantUpdates(redundantUpdates: number[] | undefined, showSymbol: boolean = true) {
  if (redundantUpdates == null) return '?';
  if (redundantUpdates.length === 0) return '-';

  return `${redundantUpdates.length} (${redundantUpdates.join(', ')})${showSymbol ? ' 🔴' : ''}`;
}
