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

export const MIN_NODE_VERSION = '22.12.0';

export class UnsupportedNodeVersionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedNodeVersionError';
  }
}

function parseVersion(version: string): number[] {
  return version.split('.').map((part) => parseInt(part, 10) || 0);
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

/**
 * Flags that make V8 do the same work in every run, so instruction counts repeat run to run.
 */
const INSTRUCTION_COUNT_NODE_FLAGS = [
  ...COMMON_NODE_FLAGS,
  // Keep JS in the Ignition interpreter: no compiler tiers that kick in at different points per process.
  // Unlike --jitless, this keeps WebAssembly, which Jest setups need (TS config files, es-module-lexer, parsers).
  '--no-opt',
  '--no-maglev',
  '--no-sparkplug',
  // No background threads for compilation or GC: their timing would change what the main thread does.
  '--single-threaded',
  '--predictable',
  // Without helper threads, incremental marking steps would run inside measured code at varying points.
  '--no-incremental-marking',
  // Same hash table layout and Math.random() sequence in every process.
  '--hash-seed=1',
  '--random-seed=1',
  // A fixed 128 MB young generation: after the minor GC Reassure runs before each run, a run never needs a scavenge.
  '--min-semi-space-size=128',
  '--max-semi-space-size=128',
];

export function getNodeFlags(mode: MeasureMode = 'default'): string[] {
  if (mode === 'render-count') {
    return RENDER_COUNT_NODE_FLAGS;
  }

  if (mode === 'instruction-count') {
    return INSTRUCTION_COUNT_NODE_FLAGS;
  }

  return [
    ...COMMON_NODE_FLAGS,
    // Disable optimizing compilers, keep the baseline compilers: sparkplug (JS), liftoff (WASM)
    '--max-opt=1',
  ];
}
