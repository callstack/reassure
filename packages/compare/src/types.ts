import type { z } from 'zod';
import type {
  MeasureEntryScheme,
  MeasureHeaderScheme,
  MeasureMetadataScheme,
  MeasureModeScheme,
  RenderIssuesScheme,
} from './type-schemas';

/** Header of performance results file. */
export type MeasureHeader = z.infer<typeof MeasureHeaderScheme>;
/** Metadata information for performance results. */
export type MeasureMetadata = z.infer<typeof MeasureMetadataScheme>;
export type MeasureMode = z.infer<typeof MeasureModeScheme>;
/**
 * Entry in the performance results file.
 *
 * - `name`: name of the test scenario
 * - `testPath`: test file the scenario is in, relative to the working directory
 * - `type`: type of the measured characteristic (render, function execution, async function execution)
 * - `runs`: number of times the measurement test was run
 * - `meanDuration`, `stdevDuration`: average and standard deviation of `durations`
 * - `durations`: measured render/execution duration of each run, without outliers
 * - `warmupDurations`: measured render/execution duration of each warmup run
 * - `outlierDurations`: statistical outliers that were removed from `durations`
 * - `meanCount`, `stdevCount`: average and standard deviation of `counts`
 * - `counts`: measured render/execution count of each run
 */
export type MeasureEntry = z.infer<typeof MeasureEntryScheme>;
export type RenderIssues = z.infer<typeof RenderIssuesScheme>;
export type MeasureType = MeasureEntry['type'];

export interface MeasureResults {
  metadata?: MeasureMetadata;
  entries: Record<string, MeasureEntry>;
}

/**
 * Compare entry for tests that have both baseline and current entry
 */
export interface CompareEntry {
  name: string;
  type: MeasureType;
  current: MeasureEntry;
  baseline: MeasureEntry;
  stability: EntryStability;
  durationDiff: number;
  relativeDurationDiff: number;
  isDurationDiffSignificant: boolean;
  countDiff: number;
  relativeCountDiff: number;
}

/**
 * Compare entry for tests that have only current entry
 */
export interface AddedEntry {
  name: string;
  type: MeasureType;
  current: MeasureEntry;
  stability: EntryStability;
  baseline?: undefined;
}

/**
 * Compare entry for tests that have only baseline entry
 */
export interface RemovedEntry {
  name: string;
  type: MeasureType;
  baseline: MeasureEntry;
  stability: EntryStability;
  current?: undefined;
}

/**
 * Compare entry for tests that have only baseline entry because the current run didn't measure their test file
 */
export interface SkippedEntry {
  name: string;
  type: MeasureType;
  baseline: MeasureEntry;
  stability: EntryStability;
  current?: undefined;
}

export interface CompareMetadata {
  current?: MeasureMetadata;
  baseline?: MeasureMetadata;
}

export interface EntryStability {
  current?: number;
  baseline?: number;
}

export interface RunStability {
  weightedAverage: number;
}

export interface CompareStability {
  current: RunStability;
  baseline?: RunStability;
}

/** Output of compare function. */
export interface CompareResult {
  mode: MeasureMode;
  metadata: CompareMetadata;
  significant: CompareEntry[];
  meaningless: CompareEntry[];
  countChanged: CompareEntry[];
  renderIssues: Array<CompareEntry | AddedEntry>;
  added: AddedEntry[];
  removed: RemovedEntry[];
  skipped: SkippedEntry[];
  errors: string[];
  warnings: string[];
  stability?: CompareStability;
}
