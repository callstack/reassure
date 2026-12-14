import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';
import * as logger from '@callstack/reassure-logger';
import type { CommandModule } from 'yargs';
import {
  CI_SCRIPT,
  DANGERFILE_FALLBACK_JS,
  DANGERFILE_FALLBACK_TS,
  DANGERFILE_JS,
  DANGERFILE_TS,
  GIT_IGNORE,
} from '../constants';
import { applyCommonOptions, CommonOptions } from '../options';
import { CI_SCRIPT_TEMPLATE, DANGERFILE_TEMPLATE, GITIGNORE_TEMPLATE } from '../templates';
import { ASCII_BYE, ASCII_HELLO } from '../utils/ascii';
import { configureLoggerOptions } from '../utils/logger';

const DANGERFILE_REASSURE_CALL = 'dangerReassure';
const REASSURE_IGNORE_ENTRIES = ['.reassure', '.reassure/', '/.reassure', '/.reassure/'];

function ignoresReassureOutput(gitIgnoreContent: string) {
  return gitIgnoreContent.split(/\r?\n/).some((line) => REASSURE_IGNORE_ENTRIES.includes(line.trim()));
}

/**
 * Generate requred Reassure files.
 */
export function run(options: CommonOptions): void {
  configureLoggerOptions(options);

  logger.color('brand', ASCII_HELLO);

  setUpCiScript();
  setUpDangerFile();
  setUpGitIgnore();

  logger.log('');
  logger.color('brand', 'Finished initalizing new Reassure testing environment.');
  logger.log('Please refer to our CI guide in order to set up your pipelines.');
  logger.log('🔗 https://callstack.github.io/reassure/docs/installation#ci-setup');

  logger.color('brand', ASCII_BYE);
}

export const command: CommandModule<{}, CommonOptions> = {
  command: ['init'],
  describe: 'Automates basic Reassure setup steps.',
  builder: (yargs) => {
    return applyCommonOptions(yargs);
  },
  handler: (args) => run(args),
};

function setUpCiScript() {
  logger.log('');
  logger.progress('#️⃣  CI Script:');

  if (existsSync(CI_SCRIPT)) {
    logger.clearLine();
    logger.log(`✅  CI Script: skipping - already exists`);
    logger.log(`🔗 ${path.resolve(CI_SCRIPT)}`);
    return;
  }

  writeFileSync(CI_SCRIPT, CI_SCRIPT_TEMPLATE, { mode: 0o755 });
  logger.clearLine();
  logger.log(`✅  CI Script: created`);
  logger.log(`🔗 ${path.resolve(CI_SCRIPT)}`);
}

function setUpDangerFile() {
  const [existingFile, fallbackFile] = queryDangerfile();

  logger.log('');
  logger.progress('#️⃣  Dangerfile:');

  if (!existingFile) {
    // If users does not have existing dangerfile, let use the JS one, as potentially less prolematic.
    writeFileSync(DANGERFILE_JS, DANGERFILE_TEMPLATE);
    logger.clearLine();
    logger.log(`✅  Dangerfile: created`);
    logger.log(`🔗 ${path.resolve(DANGERFILE_JS)}`);
    return;
  }

  const existingContent = readFileSync(existingFile, 'utf8');
  if (existingContent.includes(DANGERFILE_REASSURE_CALL)) {
    logger.clearLine();
    logger.log(`✅  Dangerfile: skipping - already contains Reassure code`);
    logger.log(`🔗 ${path.resolve(existingFile)}`);
    return;
  }

  if (!existsSync(fallbackFile)) {
    writeFileSync(fallbackFile, DANGERFILE_TEMPLATE);
  }

  logger.clearLine();
  logger.log(`⚠️   Dangerfile: created ${fallbackFile} - merge with existing ${existingFile}`);
  logger.log(`🔗 ${path.resolve(fallbackFile)}`);
}

function queryDangerfile(): [string, string] | [null, null] {
  if (existsSync(DANGERFILE_TS)) {
    return [DANGERFILE_TS, DANGERFILE_FALLBACK_TS];
  }

  if (existsSync(DANGERFILE_JS)) {
    return [DANGERFILE_JS, DANGERFILE_FALLBACK_JS];
  }

  return [null, null];
}

function setUpGitIgnore() {
  logger.log('');
  logger.progress('#️⃣  .gitignore:');

  if (!existsSync(GIT_IGNORE)) {
    writeFileSync(GIT_IGNORE, GITIGNORE_TEMPLATE);
    logger.clearLine();
    logger.log('✅  .gitignore: created');
    logger.log(`🔗 ${path.resolve(GIT_IGNORE)}`);
    return;
  }

  const existingContent = readFileSync(GIT_IGNORE, 'utf8');
  if (ignoresReassureOutput(existingContent)) {
    logger.clearLine();
    logger.log(`✅  .gitignore: skipping - already contains '.reassure' entry.`);
    logger.log(`🔗 ${path.resolve(GIT_IGNORE)}`);
    return;
  }

  const needsLineBreak = existingContent.length > 0 && !existingContent.endsWith('\n');
  appendFileSync(GIT_IGNORE, `${needsLineBreak ? '\n' : ''}${GITIGNORE_TEMPLATE}`);
  logger.clearLine();
  logger.log(`✅  .gitignore: added '.reassure' entry.`);
  logger.log(`🔗 ${path.resolve(GIT_IGNORE)}`);
}
