import * as path from 'node:path';
import { InstructionCounterError } from './errors';
import type { CounterCheckResult, InstructionCounter, InstructionCounterBackend } from './types';

interface NativeCounter {
  threadInstructions(): number;
  backend(): string;
}

function getNativeModulePath(): string {
  const packageRoot = path.dirname(require.resolve('@callstack/reassure-instruction-counter/package.json'));
  return path.join(packageRoot, 'build/Release/instruction_counter.node');
}

let cachedCounter: InstructionCounter | undefined;

function getHardwareCounter(): InstructionCounter {
  if (cachedCounter) {
    return cachedCounter;
  }

  const nativeModulePath = getNativeModulePath();
  let native: NativeCounter;
  try {
    // oxlint-disable-next-line typescript/no-require-imports, typescript/no-unsafe-assignment -- native modules can only be loaded with `require`
    native = require(nativeModulePath);
  } catch (error) {
    throw new InstructionCounterError(
      `The native instruction counter is not built (${nativeModulePath}). It is compiled on install with ` +
        `node-gyp, which needs a C compiler. Reinstall dependencies with a compiler available.\n` +
        `Cause: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  const counter: InstructionCounter = {
    backend: native.backend(),
    readThreadInstructions: () => native.threadInstructions(),
  };
  cachedCounter = counter;
  return counter;
}

const CHECK_LOOP_ITERATIONS = 1_000_000;

function runCheckLoop(): number {
  let value = 0;
  for (let index = 0; index < CHECK_LOOP_ITERATIONS; index += 1) {
    value = (value * 31 + index) % 1_000_003;
  }
  return value;
}

function measureCheckLoop(counter: InstructionCounter): number {
  const start = counter.readThreadInstructions();
  runCheckLoop();
  return counter.readThreadInstructions() - start;
}

function checkHardwareCounter(): CounterCheckResult {
  const counter = getHardwareCounter();

  let first: number;
  let second: number;
  try {
    first = measureCheckLoop(counter);
    second = measureCheckLoop(counter);
  } catch (error) {
    throw new InstructionCounterError(getPlatformHint(error));
  }

  if (first < CHECK_LOOP_ITERATIONS || second < CHECK_LOOP_ITERATIONS) {
    throw new InstructionCounterError(
      `The instruction counter (${counter.backend}) does not count: a loop of ${CHECK_LOOP_ITERATIONS} iterations ` +
        `read ${first} and ${second} instructions. This happens on virtual machines that expose the hardware ` +
        `counters without passing their counts through. Use a machine or CI runner with working hardware counters.`
    );
  }

  return { backend: counter.backend, details: `check loop: ${first}, ${second} instructions` };
}

function getPlatformHint(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (process.platform === 'linux') {
    if (/EACCES|EPERM|errno 13|errno 1\b/.test(message)) {
      return (
        `${message}\nThe kernel does not allow reading CPU counters. Set /proc/sys/kernel/perf_event_paranoid to 2 ` +
        `or lower, e.g. "sudo sysctl -w kernel.perf_event_paranoid=2".`
      );
    }
    if (/ENOENT|ENODEV|EOPNOTSUPP|errno 2\b|errno 19\b|errno 95\b/.test(message)) {
      return `${message}\nThis machine has no hardware instruction counter (common on virtual machines).`;
    }
  }
  if (process.platform === 'win32') {
    return `${message}\nWindows has no user-space instruction counter. Use the default (time) mode.`;
  }
  return message;
}

export const hardwareBackend: InstructionCounterBackend = {
  check: checkHardwareCounter,
  getCounter: getHardwareCounter,
};
