import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  assertSupportedNodeVersion,
  getJestBinPath,
  getNodeFlags,
  MIN_NODE_VERSION,
  UnsupportedNodeVersionError,
} from '../node';

describe('assertSupportedNodeVersion', () => {
  test.each(['18.20.5', '20.18.3', '22.11.0', '22.11.9'])('throws for Node.js %s', (version) => {
    expect(() => assertSupportedNodeVersion(version)).toThrow(
      `Node.js version ${MIN_NODE_VERSION} or higher is required to run performance tests (current: ${version})`
    );
    expect(() => assertSupportedNodeVersion(version)).toThrow(UnsupportedNodeVersionError);
  });

  test.each(['22.12.0', '22.20.1', '24.0.0'])('accepts Node.js %s', (version) => {
    expect(() => assertSupportedNodeVersion(version)).not.toThrow();
  });
});

describe('getNodeFlags', () => {
  test('default mode limits optimization level', () => {
    expect(getNodeFlags()).toEqual([
      '--expose-gc',
      '--no-concurrent-sweeping',
      '--max-old-space-size=4096',
      '--max-opt=1',
    ]);
    expect(getNodeFlags('default')).toEqual(getNodeFlags());
  });

  test('render-count mode keeps only the memory flag', () => {
    expect(getNodeFlags('render-count')).toEqual(['--max-old-space-size=4096']);
  });
});

describe('getJestBinPath', () => {
  let projectDir: string;

  beforeEach(() => {
    projectDir = realpathSync(mkdtempSync(join(tmpdir(), 'reassure-jest-bin-')));
    writeFileSync(join(projectDir, 'package.json'), '{}');
  });

  afterEach(() => {
    rmSync(projectDir, { recursive: true, force: true });
  });

  function installJest(bin: string | Record<string, string>) {
    const jestDir = join(projectDir, 'node_modules', 'jest');
    mkdirSync(jestDir, { recursive: true });
    writeFileSync(join(jestDir, 'package.json'), JSON.stringify({ name: 'jest', bin }));
    return jestDir;
  }

  test('resolves the Jest bin declared as an object in the project dependencies', () => {
    const jestDir = installJest({ jest: './bin/jest.js' });

    expect(getJestBinPath(projectDir)).toBe(join(jestDir, 'bin', 'jest.js'));
  });

  test('resolves the Jest bin declared as a string in the project dependencies', () => {
    const jestDir = installJest('./bin/jest.js');

    expect(getJestBinPath(projectDir)).toBe(join(jestDir, 'bin', 'jest.js'));
  });

  test('returns null when the project has no Jest installed', () => {
    expect(getJestBinPath(projectDir)).toBeNull();
  });
});
