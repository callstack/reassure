import type { Argv } from 'yargs';

export interface CommonOptions {
  silent: boolean;
  verbose: boolean;
}

export function applyCommonOptions(yargs: Argv) {
  return yargs
    .option('silent', {
      type: 'boolean',
      default: false,
      describe: 'Silence all logs except errors',
    })
    .option('verbose', {
      type: 'boolean',
      default: false,
      describe: 'Output verbose level logs',
    });
}
