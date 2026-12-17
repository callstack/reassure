import * as logger from '@callstack/reassure-logger';
import { checkInstructionCounter } from '@callstack/reassure-instruction-counter';

/**
 * Checks the instruction counter before starting the test runner, so an unusable counter fails fast with a hint
 * instead of failing inside every test.
 */
export function failOnUnusableInstructionCounter(): boolean {
  try {
    const { backend, loopInstructions } = checkInstructionCounter();
    logger.verbose(`Instruction counter: ${backend}, check loop: ${loopInstructions.join(', ')} instructions`);
    return false;
  } catch (error) {
    logger.error(
      `❌  Instruction-count mode cannot run on this machine.\n${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
    return true;
  }
}
