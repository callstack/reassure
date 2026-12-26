import { dirname, resolve } from 'node:path';
import type { MeasureMode } from '@callstack/reassure-compare';

type JestPackageJson = { bin: string | { jest: string } };

export function getJestBinPath() {
  try {
    // oxlint-disable-next-line typescript/no-require-imports, typescript/no-unsafe-assignment -- Jest is installed by the user, so it is resolved at runtime
    const { bin }: JestPackageJson = require('jest/package.json');
    const jestPackagePath = dirname(require.resolve('jest/package.json'));
    return resolve(jestPackagePath, typeof bin === 'string' ? bin : bin.jest);
  } catch {
    return null;
  }
}

export const MIN_NODE_VERSION = '22.12.0';

export class UnsupportedNodeVersionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedNodeVersionError';
  }
}

function parseVersion(version: string): number[] {
  return version.split('.').map((part) => Number.parseInt(part, 10) || 0);
}

function isVersionAtLeast(version: string, minimumVersion: string): boolean {
  const actualParts = parseVersion(version);
  const minimumParts = parseVersion(minimumVersion);

  for (let index = 0; index < minimumParts.length; index += 1) {
    const actual = actualParts[index] ?? 0;
    if (actual !== minimumParts[index]) {
      return actual > minimumParts[index];
    }
  }

  return true;
}

export function assertSupportedNodeVersion(version: string = process.versions.node): void {
  if (!isVersionAtLeast(version, MIN_NODE_VERSION)) {
    throw new UnsupportedNodeVersionError(
      `Node.js version ${MIN_NODE_VERSION} or higher is required to run performance tests (current: ${version})`
    );
  }
}

const MEMORY_FLAGS = [
  // Increase max memory size to reduce garbage collection frequency
  '--max-old-space-size=4096',
];

const RENDER_COUNT_NODE_FLAGS = [...MEMORY_FLAGS];

const COMMON_NODE_FLAGS = [
  // Expose garbage collector to be able to run it manually
  '--expose-gc',
  // Disable concurrent sweeping to make measurements more stable
  '--no-concurrent-sweeping',
  ...MEMORY_FLAGS,
];

export function getNodeFlags(mode: MeasureMode = 'default'): string[] {
  if (mode === 'render-count') {
    return RENDER_COUNT_NODE_FLAGS;
  }

  return [
    ...COMMON_NODE_FLAGS,
    // Disable optimizing compilers, keep the baseline compilers: sparkplug (JS), liftoff (WASM)
    '--max-opt=1',
  ];
}
