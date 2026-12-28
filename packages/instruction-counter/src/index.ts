import * as path from 'node:path';

interface NativeCounter {
  threadInstructions(): number;
  backend(): string;
}

export interface InstructionCounter {
  /** Platform API used to read the counter, e.g. `linux:perf_event_open`. */
  backend: string;
  /** User-space CPU instructions retired by the calling thread so far. Only differences between reads are meaningful. */
  readThreadInstructions(): number;
}

export class InstructionCounterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InstructionCounterError';
  }
}

const PACKAGE_ROOT = path.dirname(require.resolve('@callstack/reassure-instruction-counter/package.json'));
const NATIVE_MODULE_PATH = path.join(PACKAGE_ROOT, 'build/Release/instruction_counter.node');

let cachedCounter: InstructionCounter | undefined;

/**
 * Loads the native counter. Throws `InstructionCounterError` with a hint when it cannot be used on this machine.
 */
export function getInstructionCounter(): InstructionCounter {
  if (cachedCounter) {
    return cachedCounter;
  }

  let native: NativeCounter;
  try {
    // oxlint-disable-next-line typescript/no-require-imports, typescript/no-unsafe-assignment -- native modules can only be loaded with `require`
    native = require(NATIVE_MODULE_PATH);
  } catch (error) {
    throw new InstructionCounterError(
      `The native instruction counter is not built (${NATIVE_MODULE_PATH}). It is compiled on install with ` +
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

export interface CounterCheckResult {
  backend: string;
  /** Instructions counted for a fixed loop, read twice. */
  loopInstructions: [number, number];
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

/**
 * Checks that the counter works on this machine: it can be opened, it counts, and it counts work (a fixed loop must
 * cost at least one instruction per iteration). Some virtual machines expose the counter but always read 0.
 */
export function checkInstructionCounter(): CounterCheckResult {
  const counter = getInstructionCounter();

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

  return { backend: counter.backend, loopInstructions: [first, second] };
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
