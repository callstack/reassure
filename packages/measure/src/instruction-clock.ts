import type * as InstructionCounterPackage from '@callstack/reassure-instruction-counter';

const INSTRUCTIONS_PER_UNIT = 1_000_000;

let counter: InstructionCounterPackage.InstructionCounter | undefined;

export function readInstructionClock(): number {
  counter ??= loadCounter();
  return counter.readThreadInstructions() / INSTRUCTIONS_PER_UNIT;
}

function loadCounter() {
  // oxlint-disable-next-line typescript/no-require-imports, typescript/no-unsafe-assignment -- the package is optional
  const counterPackage: typeof InstructionCounterPackage = require('@callstack/reassure-instruction-counter');
  return counterPackage.getInstructionCounter();
}
