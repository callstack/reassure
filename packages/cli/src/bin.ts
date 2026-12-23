#!/usr/bin/env node
import yargs from 'yargs/yargs';
import { hideBin } from 'yargs/helpers';
// eslint-disable-next-line import/no-extraneous-dependencies
import packageJson from '@callstack/reassure-cli/package.json' with { type: 'json' };
import { command as init } from './commands/init';
import { command as checkStability } from './commands/check-stability';
import { command as measure } from './commands/measure';

void yargs(hideBin(process.argv))
  .command(measure)
  .command(init)
  .command(checkStability)
  .version(packageJson.version)
  .help()
  .demandCommand(1, 'Please specify a command')
  .recommendCommands()
  .strict()
  .parse();
