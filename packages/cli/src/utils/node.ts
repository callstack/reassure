import { dirname, resolve } from 'node:path';
import type { MeasureMode } from '@callstack/reassure-compare';

export function getJestBinPath() {
  try {
    // eslint-disable-next-line import/no-extraneous-dependencies
    const jestPackageJson = require('jest/package.json');
    const jestPackagePath = dirname(require.resolve('jest/package.json'));
    return resolve(jestPackagePath, jestPackageJson.bin.jest || jestPackageJson.bin);
  } catch {
    return null;
  }
}

export const MIN_NODE_VERSION = { major: 22, minor: 12 };

export class UnsupportedNodeVersionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedNodeVersionError';
  }
}

export function assertSupportedNodeVersion(version: string = process.versions.node): void {
  const [major, minor] = version.split('.').map((part) => parseInt(part, 10));
  const isSupported =
    major > MIN_NODE_VERSION.major || (major === MIN_NODE_VERSION.major && minor >= MIN_NODE_VERSION.minor);

  if (!isSupported) {
    throw new UnsupportedNodeVersionError(
      `Node.js version ${MIN_NODE_VERSION.major}.${MIN_NODE_VERSION.minor}.0 or higher is required to run performance tests (current: ${version})`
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
