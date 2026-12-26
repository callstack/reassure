import * as logger from '@callstack/reassure-logger';

export const errors: string[] = [];
export const warnings: string[] = [];

export function logError(message: string, ...args: unknown[]) {
  errors.push(message);
  logger.error(`🛑 ${message}`, ...args);
}

export function logWarning(message: string) {
  warnings.push(message);
  logger.warn(`🟡 ${message}`);
}
