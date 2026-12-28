import type { CommandModule } from 'yargs';
import { applyCommonOptions, type CommonOptions } from '../options';
import { configureLoggerOptions } from '../utils/logger';
import { failOnUnsupportedNodeVersion, run as measure } from './measure';

export async function run(options: CommonOptions) {
  configureLoggerOptions(options);

  if (failOnUnsupportedNodeVersion()) {
    return;
  }

  await measure({ ...options, baseline: true });
  await measure({ ...options, baseline: false, compare: true });
}

export const command: CommandModule<object, CommonOptions> = {
  command: 'check-stability',
  describe: 'Checks how stable is the current machine by running measurements twice for the same code',
  builder: (yargs) => {
    return applyCommonOptions(yargs);
  },
  handler: (args) => run(args),
};
