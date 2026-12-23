import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as logger from '@callstack/reassure-logger';
import { compareResults } from '../../compare';
import type { CompareResult, MeasureEntry } from '../../types';
import { printToConsole } from '../console';
import { writeToJson } from '../json';
import { writeToMarkdown } from '../markdown';

jest.mock('@callstack/reassure-logger', () => ({
  ...jest.requireActual('@callstack/reassure-logger'),
  log: jest.fn(),
}));

const entry = (name: string, overrides: Partial<MeasureEntry> = {}): MeasureEntry => ({
  name,
  type: 'render',
  runs: 3,
  meanDuration: 10,
  stdevDuration: 0,
  durations: [10, 10, 10],
  meanCount: 1,
  stdevCount: 0,
  counts: [1, 1, 1],
  ...overrides,
});

const entries = (list: MeasureEntry[]) => Object.fromEntries(list.map((item) => [item.name, item]));

function buildResult(mode?: 'default' | 'render-count'): CompareResult {
  return compareResults(
    {
      metadata: mode ? { mode } : {},
      entries: entries([
        entry('same', { meanDuration: 100, durations: [100, 100, 100] }),
        entry('counted', { meanCount: 3 }),
      ]),
    },
    {
      metadata: mode ? { mode } : {},
      entries: entries([entry('same', { stdevDuration: 1 }), entry('counted')]),
    }
  );
}

function consoleOutput() {
  return jest
    .mocked(logger.log)
    .mock.calls.map((call) => call[0])
    .join('\n');
}

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reassure-output-'));
  jest.mocked(logger.log).mockClear();
});

describe('console output', () => {
  it('shows duration and stability sections in default mode', () => {
    printToConsole(buildResult());
    const output = consoleOutput();

    expect(output).toContain('Significant changes to duration');
    expect(output).toContain('Meaningless changes to duration');
    expect(output).toContain('Stability');
    expect(output).not.toContain('Render count mode');
  });

  it('shows the mode note and no duration or stability sections in render count mode', () => {
    printToConsole(buildResult('render-count'));
    const output = consoleOutput();

    expect(output).toContain('Render count mode');
    expect(output).toContain('Render count changes');
    expect(output).toContain('counted [render]');
    expect(output).not.toContain('changes to duration');
    expect(output).not.toContain('Stability');
    expect(output).not.toContain('| stability');
    expect(output).not.toContain(' ms');
  });
});

describe('markdown output', () => {
  async function buildMarkdown(result: CompareResult) {
    const file = path.join(dir, 'output.md');
    await writeToMarkdown(file, result);
    return fs.readFileSync(file, 'utf8');
  }

  it('shows the Reassure version in the header', async () => {
    const { version } = jest.requireActual('../../../package.json');
    const markdown = await buildMarkdown(buildResult());

    expect(markdown).toContain(`- **Reassure**: [${version}](https://github.com/callstack/reassure)`);
  });

  it('shows duration and stability sections in default mode', async () => {
    const markdown = await buildMarkdown(buildResult());

    expect(markdown).toContain('Significant Changes To Duration');
    expect(markdown).toContain('Meaningless Changes To Duration');
    expect(markdown).toContain('Stability');
    expect(markdown).not.toContain('Render count mode');
  });

  it('shows the mode note and no duration or stability sections in render count mode', async () => {
    const markdown = await buildMarkdown(buildResult('render-count'));

    expect(markdown).toContain('Render count mode');
    expect(markdown).toContain('Render Count Changes');
    expect(markdown).toContain('counted');
    expect(markdown).not.toContain('Changes To Duration');
    expect(markdown).not.toContain('Stability');
    expect(markdown).not.toContain('| Duration');
    expect(markdown).not.toContain(' ms');
  });
});

describe('JSON output', () => {
  async function readJson(result: CompareResult) {
    const file = path.join(dir, 'output.json');
    await writeToJson(file, result);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }

  it('includes mode "default" and stability in default mode', async () => {
    const json = await readJson(buildResult());

    expect(json.mode).toBe('default');
    expect(json.stability).toBeDefined();
    expect(json.significant).toHaveLength(1);
  });

  it('includes mode "render-count", empty duration sections and no stability in render count mode', async () => {
    const json = await readJson(buildResult('render-count'));

    expect(json.mode).toBe('render-count');
    expect(json.significant).toEqual([]);
    expect(json.meaningless).toEqual([]);
    expect(json).not.toHaveProperty('stability');
    expect(json.countChanged).toHaveLength(1);
  });
});
