import { z } from 'zod';
import { MeasureHeaderScheme, MeasureEntryScheme } from '../type-schemas';
import type { MeasureEntry, MeasureHeader } from '../types';

const MeasureEntryArraySchema = z.array(MeasureEntryScheme);

export type DuplicatedName = {
  name: string;
  count: number;
  testPaths: string[];
};

export class DuplicatedNamesError extends Error {
  readonly duplicatedNames: DuplicatedName[];

  constructor(duplicatedNames: DuplicatedName[]) {
    super(formatDuplicatedNamesMessage(duplicatedNames));
    this.name = 'DuplicatedNamesError';
    this.duplicatedNames = duplicatedNames;
  }
}

export function parseHeader(header: unknown): MeasureHeader | null {
  return MeasureHeaderScheme.parse(header);
}

export function parseMeasureEntries(entries: unknown): MeasureEntry[] {
  const parsedEntries = MeasureEntryArraySchema.parse(entries);

  const duplicatedNames = findDuplicatedNames(parsedEntries);
  if (duplicatedNames.length > 0) {
    throw new DuplicatedNamesError(duplicatedNames);
  }

  return parsedEntries;
}

export function findDuplicatedNames(entries: Array<Pick<MeasureEntry, 'name' | 'testPath'>>): DuplicatedName[] {
  const entriesByName = new Map<string, Array<Pick<MeasureEntry, 'testPath'>>>();
  entries.forEach((entry) => {
    entriesByName.set(entry.name, [...(entriesByName.get(entry.name) ?? []), entry]);
  });

  return [...entriesByName]
    .filter(([, entriesWithName]) => entriesWithName.length > 1)
    .map(([name, entriesWithName]) => ({
      name,
      count: entriesWithName.length,
      testPaths: getUniqueTestPaths(entriesWithName),
    }));
}

function getUniqueTestPaths(entries: Array<Pick<MeasureEntry, 'testPath'>>): string[] {
  const testPaths = entries.map((entry) => entry.testPath).filter((testPath) => testPath !== undefined);
  return [...new Set(testPaths)];
}

function formatDuplicatedNamesMessage(duplicatedNames: DuplicatedName[]): string {
  const duplicatedNameLines = duplicatedNames.map(({ name, count, testPaths }) => {
    const location = testPaths.length > 0 ? ` in ${testPaths.join(', ')}` : '';
    return ` - "${name}" recorded ${count} times${location}`;
  });

  return [
    'Your performance results contain more than one record with the same test name:',
    ...duplicatedNameLines,
    '',
    'Reassure matches baseline and current results by test name, so each test name must be recorded once per run.',
    'Common causes:',
    ' - a test calls measureRenders, measureFunction or measureAsyncFunction more than once',
    ' - tests with the same name in different test files or describe blocks',
    ' - test.each with a title that does not include its parameters (e.g. add %s or $variable)',
    ' - jest.retryTimes retried a test that had already recorded a measurement',
  ].join('\n');
}
