export { compare, validateResultsFile } from './compare';
export { DuplicatedNamesError } from './utils/validate';
export { formatMetadata } from './utils/format';

export type { DuplicatedName } from './utils/validate';
export type {
  MeasureHeader,
  MeasureMetadata,
  MeasureMode,
  MeasureEntry,
  CompareResult,
  CompareMetadata,
  CompareStability,
  CompareEntry,
  AddedEntry,
  RemovedEntry,
  SkippedEntry,
  RunStability,
  EntryStability,
  RenderIssues,
} from './types';
