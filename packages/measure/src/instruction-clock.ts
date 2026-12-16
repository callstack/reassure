import { getInstructionCounter } from '@callstack/reassure-instruction-counter';

const INSTRUCTIONS_PER_UNIT = 1_000_000;

let readThreadInstructions: (() => number) | undefined;

/**
 * Reads the instruction-count clock: millions of CPU instructions retired by the calling (JS) thread. Loads the
 * native counter on first use, so default mode never touches it.
 */
export function readInstructionClock(): number {
  if (!readThreadInstructions) {
    readThreadInstructions = getInstructionCounter().readThreadInstructions;
  }
  return readThreadInstructions() / INSTRUCTIONS_PER_UNIT;
}
