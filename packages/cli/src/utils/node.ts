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
  // External fact: a larger heap reduces the garbage collection frequency.
  '--max-old-space-size=4096',
];

const RENDER_COUNT_NODE_FLAGS = MEMORY_FLAGS;

const COMMON_NODE_FLAGS = [
  // External fact: exposes the garbage collector, so that Reassure can run it manually.
  '--expose-gc',
  // External fact: concurrent sweeping makes measurements less stable.
  '--no-concurrent-sweeping',
  ...MEMORY_FLAGS,
];

const DURATION_NODE_FLAGS = [
  ...COMMON_NODE_FLAGS,
  // External fact: disables the optimizing compilers, and keeps the baseline ones: Sparkplug (JS) and Liftoff (WASM).
  '--max-opt=1',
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

  return DURATION_NODE_FLAGS;
}
