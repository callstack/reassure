import type * as InstructionCounterPackage from '@callstack/reassure-instruction-counter';
import * as logger from '@callstack/reassure-logger';

const PACKAGE_NAME = '@callstack/reassure-instruction-counter';

export function findUsableInstructionCounter(): string | undefined {
  try {
    const { backend, details } = loadPackage().checkInstructionCounter();
    logger.verbose(`Instruction counter: ${backend}, ${details}`);
    return `${backend} (${process.arch})`;
  } catch (error) {
    logger.error(`❌  Instruction-count mode cannot run on this machine.\n${getErrorMessage(error)}`);
    process.exitCode = 1;
    return undefined;
  }
}

function loadPackage(): typeof InstructionCounterPackage {
  // oxlint-disable-next-line typescript/no-require-imports, typescript/no-unsafe-return -- the package is optional
  return require('@callstack/reassure-instruction-counter');
}

function getErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }

  if (error.message.startsWith(`Cannot find module '${PACKAGE_NAME}'`)) {
    return `This mode needs an optional package. Install it in the same version as "reassure", e.g. "npm install -D ${PACKAGE_NAME}".`;
  }

  return error.message;
}
