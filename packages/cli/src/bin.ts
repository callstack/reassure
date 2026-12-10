#!/usr/bin/env node
import yargs from 'yargs/yargs';
import { hideBin } from 'yargs/helpers';
import { command as init } from './commands/init';
import { command as checkStability } from './commands/check-stability';
import { command as measure } from './commands/measure';
import { getCliVersion } from './utils/package-version';

void yargs(hideBin(process.argv))
  .command(measure)
  .command(init)
  .command(checkStability)
  .version(getCliVersion() ?? 'unknown')
  .help()
  .demandCommand(1, 'Please specify a command')
  .recommendCommands()
  .strict()
  .parse();
