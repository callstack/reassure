import { buildRegExp, digit, repeat } from 'ts-regex-builder';
import type { CompareEntry, MeasureEntry, MeasureMetadata, MeasureMode } from '../types';
import { median } from './stats';

const MIN_VISIBLE_RELATIVE_CHANGE = 0.005;
const MIN_VISIBLE_RELATIVE_INSTRUCTION_CHANGE = 0.00005;

export function formatPercent(value: number, fractionDigits = 1): string {
  const valueAsPercent = value * 100;
  return `${valueAsPercent.toFixed(fractionDigits)}%`;
}

/**
 * Instruction counts are steady enough that changes below 0.5% are real, so they are shown with two decimals.
 */
export function formatPercentChange(value: number, mode?: MeasureMode): string {
  const isInstructionCount = mode === 'instruction-count';
  const fractionDigits = isInstructionCount ? 2 : 1;
  const absValue = Math.abs(value);

  const minVisibleChange = isInstructionCount ? MIN_VISIBLE_RELATIVE_INSTRUCTION_CHANGE : MIN_VISIBLE_RELATIVE_CHANGE;
  if (absValue < minVisibleChange) return `±${(0).toFixed(fractionDigits)}%`;

  return `${value >= 0 ? '+' : '-'}${formatPercent(absValue, fractionDigits)}`;
}

/**
 * Formats a duration: milliseconds, or millions of CPU instructions in instruction-count mode.
 */
export function formatDuration(duration: number, mode?: MeasureMode): string {
  return mode === 'instruction-count' ? `${duration.toFixed(2)} M instr` : `${duration.toFixed(1)} ms`;
}

export function formatDurationDiff(value: number, mode?: MeasureMode): string {
  if (value > 0) {
    return `+${formatDuration(value, mode)}`;
  }
  if (value < 0) {
    return formatDuration(value, mode);
  }
  return mode === 'instruction-count' ? '0 M instr' : '0 ms';
}

/**
 * The value an entry is compared and reported by. Instruction counts keep every run (outliers are real work), so
 * the median stops one GC-heavy run from moving the result; time keeps the mean.
 */
export function getEntryDuration(entry: MeasureEntry, mode?: MeasureMode): number {
  if (mode === 'instruction-count' && entry.durations.length > 0) {
    return median(entry.durations);
  }
  return entry.meanDuration;
}

export function formatCount(value?: number) {
  if (value == null) {
    return '?';
  }

  return Number.isInteger(value) ? `${value}` : value.toFixed(2);
}

export function formatCountDiff(current: number, baseline: number): string {
  const diff = current - baseline;
  if (diff > 0) {
    return `+${formatCount(diff)}`;
  }
  if (diff < 0) {
    return formatCount(diff);
  }

  return '±0';
}

export function formatCountChange(current?: number, baseline?: number): string {
  let output = `${formatCount(baseline)} → ${formatCount(current)}`;

  if (baseline != null && current != null && baseline !== current) {
    const parts = [formatCountDiff(current, baseline)];

    if (baseline > 0) {
      const relativeDiff = (current - baseline) / baseline;
      parts.push(formatPercentChange(relativeDiff));
    }

    output += ` (${parts.join(', ')})`;
  }

  output += ` ${getCountChangeSymbols(current, baseline)}`;
  return output;
}

export function formatDurationChange(entry: CompareEntry, mode?: MeasureMode) {
  const baselineDuration = getEntryDuration(entry.baseline, mode);
  const currentDuration = getEntryDuration(entry.current, mode);

  let output = `${formatDuration(baselineDuration, mode)} → ${formatDuration(currentDuration, mode)}`;

  if (baselineDuration !== currentDuration) {
    output += ` (${formatDurationDiff(entry.durationDiff, mode)}, ${formatPercentChange(entry.relativeDurationDiff, mode)})`;
  }

  output += ` ${getDurationChangeSymbols(entry)}`;

  return output;
}

function getDurationChangeSymbols(entry: CompareEntry) {
  if (!entry.isDurationDiffSignificant) {
    if (entry.relativeDurationDiff > 0.15) return '🔴';
    if (entry.relativeDurationDiff < -0.15) return '🟢';
    return '';
  }

  // A significant change is at least the mode's threshold (5% for time, less for instruction counts).
  if (entry.relativeDurationDiff > 0.33) return '🔴🔴';
  if (entry.relativeDurationDiff > 0) return '🔴';
  if (entry.relativeDurationDiff < -0.33) return '🟢🟢';
  if (entry.relativeDurationDiff < 0) return ' 🟢';

  return '';
}

function getCountChangeSymbols(current?: number, baseline?: number) {
  if (current == null || baseline == null) {
    return '';
  }

  const diff = current - baseline;
  if (diff > 1.5) return '🔴🔴';
  if (diff > 0.5) return '🔴';
  if (diff < -1.5) return '🟢🟢';
  if (diff < -0.5) return '🟢';

  return '';
}

function formatCommitMetadata(metadata?: MeasureMetadata) {
  if (metadata?.branch && metadata?.commitHash) {
    return `${metadata.branch} (${metadata.commitHash})`;
  }

  return metadata?.branch || metadata?.commitHash || '(unknown)';
}

const isoDateMilliseconds = buildRegExp(['.', repeat(digit, 3), 'Z']);

function formatDateTime(dateString: string) {
  return dateString.replace('T', ' ').replace(isoDateMilliseconds, 'Z');
}

export function formatMetadata(metadata?: MeasureMetadata) {
  let result = formatCommitMetadata(metadata);
  if (metadata?.creationDate) {
    result += ` - ${formatDateTime(metadata.creationDate)}`;
  }

  return result;
}

export function formatScenarioCount(count: number) {
  return count === 1 ? '1 scenario' : `${count} scenarios`;
}

export const RENDER_COUNT_MODE_NOTE =
  'Render count mode: only render counts are compared. Durations, run stability and function measurements are not reported.';
