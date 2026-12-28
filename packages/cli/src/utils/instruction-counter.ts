import { checkInstructionCounter } from '@callstack/reassure-instruction-counter';
import * as logger from '@callstack/reassure-logger';

export function findUsableInstructionCounter(): string | undefined {
  try {
    const { backend, details } = checkInstructionCounter();
    logger.verbose(`Instruction counter: ${backend}, ${details}`);
    return backend;
  } catch (error) {
    logger.error(
      `❌  Instruction-count mode cannot run on this machine.\n${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
    return undefined;
  }
}
