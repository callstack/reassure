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

const REDUCE_GARBAGE_COLLECTION_FREQUENCY = '--max-old-space-size=4096';
const EXPOSE_MANUAL_GARBAGE_COLLECTION = '--expose-gc';
const DISABLE_CONCURRENT_SWEEPING = '--no-concurrent-sweeping';
const USE_ONLY_BASELINE_COMPILERS = '--max-opt=1';

const RENDER_COUNT_NODE_FLAGS = [REDUCE_GARBAGE_COLLECTION_FREQUENCY];
const DURATION_NODE_FLAGS = [
  EXPOSE_MANUAL_GARBAGE_COLLECTION,
  DISABLE_CONCURRENT_SWEEPING,
  REDUCE_GARBAGE_COLLECTION_FREQUENCY,
  USE_ONLY_BASELINE_COMPILERS,
];

export function getNodeFlags(mode: MeasureMode = 'default'): string[] {
  return mode === 'render-count' ? RENDER_COUNT_NODE_FLAGS : DURATION_NODE_FLAGS;
}
