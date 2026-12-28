import { checkInstructionCounter } from '@callstack/reassure-instruction-counter';
import * as logger from '@callstack/reassure-logger';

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
