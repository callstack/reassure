import { hardwareBackend } from './hardware-backend';
import type { CounterCheckResult, InstructionCounter, InstructionCounterBackend } from './types';

export { InstructionCounterError } from './errors';
export type { CounterCheckResult, InstructionCounter } from './types';

const backend: InstructionCounterBackend = hardwareBackend;

/**
 * Loads the instruction counter. Throws `InstructionCounterError` with a hint when it cannot be used on this machine.
 */
export function getInstructionCounter(): InstructionCounter {
  return backend.getCounter();
}

/**
 * Checks that instructions can be counted on this machine. Some virtual machines expose a counter that always reads 0,
 * so the hardware backend also counts a fixed loop, which must cost at least one instruction per iteration.
 */
export function checkInstructionCounter(): CounterCheckResult {
  return backend.check();
}
