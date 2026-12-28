import { getInstructionCounter, type InstructionCounter } from '@callstack/reassure-instruction-counter';

const INSTRUCTIONS_PER_UNIT = 1_000_000;

let counter: InstructionCounter | undefined;

export function readInstructionClock(): number {
  counter ??= getInstructionCounter();
  return counter.readThreadInstructions() / INSTRUCTIONS_PER_UNIT;
}
