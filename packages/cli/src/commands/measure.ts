import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compare, formatMetadata, validateResultsFile } from '@callstack/reassure-compare';
import type { MeasureMetadata, MeasureMode } from '@callstack/reassure-compare';
import * as logger from '@callstack/reassure-logger';
import type { CommandModule } from 'yargs';
import { RESULTS_DIRECTORY, RESULTS_FILE, BASELINE_FILE } from '../constants';
import { applyCommonOptions, type CommonOptions } from '../options';
import { getGitBranch, getGitCommitHash } from '../utils/git';
import { findUsableInstructionCounter } from '../utils/instruction-counter';
import { configureLoggerOptions } from '../utils/logger';
import { assertSupportedNodeVersion, getJestBinPath, getNodeFlags, UnsupportedNodeVersionError } from '../utils/node';

// External fact: the default `testMatch` of Jest is `**/__tests__/**/*.[jt]s?(x)` and `**/?(*.)+(spec|test).[jt]s?(x)`.
const DEFAULT_TEST_MATCH = ['**/__perf__/**/*.[jt]s?(x)', '**/*.(perf|perf-test).[jt]s?(x)'];

const EXPERIMENTAL_MODES = new Set<MeasureMode>(['instruction-count']);

export interface MeasureOptions extends CommonOptions {
  baseline?: boolean;
  mode?: MeasureMode;
  compare?: boolean;
  branch?: string;
  commitHash?: string;
  testMatch?: string[];
  testRegex?: string[];
  // External fact: yargs puts the arguments after the `--` separator in `_`. Reassure passes them to the test runner.
  _?: string[];
}

export function failOnUnsupportedNodeVersion(): boolean {
  try {
    assertSupportedNodeVersion();
    return false;
  } catch (error) {
    if (!(error instanceof UnsupportedNodeVersionError)) {
      throw error;
    }

    logger.error(`❌  ${error.message}`);
    process.exitCode = 1;
    return true;
  }
}

type MeasureEnvironment = Pick<MeasureMetadata, 'instructionCounter'>;

function findSupportedEnvironment(mode: MeasureMode): MeasureEnvironment | undefined {
  if (failOnUnsupportedNodeVersion()) {
    return undefined;
  }

  if (mode !== 'instruction-count') {
    return {};
  }

  const instructionCounter = findUsableInstructionCounter();
  return instructionCounter ? { instructionCounter } : undefined;
}

function formatMode(mode: MeasureMode): string {
  return EXPERIMENTAL_MODES.has(mode) ? `${mode} (experimental)` : mode;
}

export async function run(options: MeasureOptions) {
  configureLoggerOptions(options);

  const mode: MeasureMode = options.mode ?? 'default';
  const environment = findSupportedEnvironment(mode);
  if (!environment) {
    return;
  }

  const measurementType = options.baseline ? 'Baseline' : 'Current';

  const metadata = { ...(await buildMetadata(options, mode)), ...environment };

  logger.log(`\n❇️  Running performance tests:`);
  logger.log(` - ${measurementType}: ${formatMetadata(metadata)}`);
  logger.log(` - Mode: ${formatMode(mode)}\n`);

  mkdirSync(RESULTS_DIRECTORY, { recursive: true });

  const outputFile = options.baseline ? BASELINE_FILE : RESULTS_FILE;
  rmSync(outputFile, { force: true });

  const header = { metadata };
  writeFileSync(outputFile, JSON.stringify(header) + '\n');

  const otherResultsFile = options.baseline ? RESULTS_FILE : BASELINE_FILE;
  const otherResultsFileSizeBefore = getFileSizeOrZero(otherResultsFile);

  logger.verbose(`Node.js version: ${process.versions.node}`);

  const testRunnerPath = process.env.TEST_RUNNER_PATH ?? getJestBinPath();
  if (!testRunnerPath) {
    logger.error(
      `❌ Unable to find Jest binary path. Pass explicit $TEST_RUNNER_PATH env variable to resolve the issue.`
    );
    process.exitCode = 1;
    return;
  }

  const nodeArgs = [...getNodeFlags(mode), testRunnerPath, ...buildTestRunnerArgs(options)];
  logger.verbose('Running tests using command:');
  logger.verbose(`$ ${process.execPath} \\\n    ${nodeArgs.map((arg) => JSON.stringify(arg)).join(' \\\n    ')}\n`);

  const spawnInfo = spawnSync(process.execPath, nodeArgs, {
    stdio: 'inherit',
    env: {
      ...process.env,
      REASSURE_OUTPUT_FILE: outputFile,
      REASSURE_MODE: mode,
      REASSURE_SILENT: options.silent.toString(),
      REASSURE_VERBOSE: options.verbose.toString(),
    },
  });

  logger.newLine();

  const appendedToOtherResultsFile = getFileSizeOrZero(otherResultsFile) > otherResultsFileSizeBefore;
  if (appendedToOtherResultsFile) {
    logger.error(
      `❌  Performance measurements were written to ${otherResultsFile} instead of ${outputFile}.\n` +
        `This usually happens when a build-time plugin inlines environment variables (e.g. ` +
        `babel-plugin-transform-inline-environment-variables) into Reassure code and Jest reuses a stale cached ` +
        `transform. Exclude Reassure packages from that plugin or transformation, run 'jest --clearCache', then ` +
        `re-run both 'reassure --baseline' and 'reassure'.\n`
    );
    process.exitCode = 1;
  }

  if (spawnInfo.status !== 0) {
    logger.error(`❌  Test runner (${testRunnerPath}) exited with error code ${String(spawnInfo.status)}`);
    process.exitCode = 1;
    return;
  }

  if (appendedToOtherResultsFile) {
    return;
  }

  if (!existsSync(outputFile)) {
    logger.error(`❌  Something went wrong, ${measurementType} performance file (${outputFile}) does not exist\n`);
    return;
  }

  const resultsFileError = findResultsFileError(outputFile);
  if (resultsFileError) {
    logger.error(`❌  Invalid ${measurementType} performance file (${outputFile}):\n${resultsFileError.message}\n`);
    process.exitCode = 1;
    return;
  }

  logger.log(`✅  Written ${measurementType} performance measurements to ${outputFile}`);
  logger.log(`🔗 ${resolve(outputFile)}\n`);

  if (options.baseline) {
    logger.log("Hint: You can now run 'reassure' to measure & compare performance against modified code.\n");
    return;
  }

  if (options.compare) {
    await compareWithBaselineIfExists();
  }
}

async function buildMetadata(options: MeasureOptions, mode: MeasureMode): Promise<MeasureMetadata> {
  return {
    creationDate: new Date().toISOString(),
    branch: options.branch ?? (await getGitBranch()),
    commitHash: options.commitHash ?? (await getGitCommitHash()),
    mode,
    nodeVersion: process.versions.node,
  };
}

async function compareWithBaselineIfExists() {
  if (existsSync(BASELINE_FILE)) {
    await compare();
    return;
  }

  logger.log(
    `Baseline performance file does not exist, run 'reassure --baseline' on your baseline code branch to create it.\n`
  );
}

export const command: CommandModule<object, MeasureOptions> = {
  command: ['measure', '$0'],
  describe: '[Default] Gather performance measurements by running performance tests.',
  builder: (yargs) => {
    return applyCommonOptions(yargs)
      .option('baseline', {
        type: 'boolean',
        default: false,
        describe: 'Save measurements as baseline instead of current',
      })
      .option('mode', {
        type: 'string',
        choices: ['default', 'render-count', 'instruction-count'] as const,
        default: 'default' as const,
        describe:
          'Measurement mode. "render-count" runs faster (fewer runs, no GC, optimizing JIT enabled) and reports only render counts, not durations. "instruction-count" (experimental) measures CPU instructions (in millions) instead of time, which barely varies between runs; it needs hardware counters (Linux or macOS)',
      })
      .option('compare', {
        type: 'boolean',
        default: true,
        describe: 'Outputs performance comparison results',
      })
      .option('branch', {
        type: 'string',
        describe: 'Branch name of current code to be included in the report',
      })
      .option('commit-hash', {
        type: 'string',
        describe: 'Commit hash of current code to be included in the report',
      })
      .option('testMatch', {
        type: 'string',
        array: true,
        describe: 'The glob patterns Reassure uses to detect perf test files',
      })
      .option('testRegex', {
        type: 'string',
        array: true,
        describe: 'The regexp patterns Reassure uses to detect perf test files',
      });
  },
  handler: (args) => run(args),
};

function getFileSizeOrZero(path: string): number {
  return statSync(path, { throwIfNoEntry: false })?.size ?? 0;
}

function findResultsFileError(resultsFile: string): Error | undefined {
  try {
    validateResultsFile(resultsFile);
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }

  return undefined;
}

function splitTestRunnerArgs(value: string): string[] {
  const args: string[] = [];
  let current = '';
  let hasToken = false;
  let quote: string | null = null;

  for (const char of value) {
    if (quote) {
      if (char === quote) {
        quote = null;
      } else {
        current += char;
      }
    } else if (char === '"' || char === "'") {
      quote = char;
      hasToken = true;
    } else if (/\s/.test(char)) {
      if (hasToken) {
        args.push(current);
        current = '';
        hasToken = false;
      }
    } else {
      current += char;
      hasToken = true;
    }
  }

  if (hasToken) {
    args.push(current);
  }

  return args;
}

function buildTestRunnerArgs(options: MeasureOptions): string[] {
  const baseArgs =
    process.env.TEST_RUNNER_ARGS !== undefined
      ? splitTestRunnerArgs(process.env.TEST_RUNNER_ARGS)
      : buildDefaultTestRunnerArgs(options);
  const passthroughArgs = (options._ ?? []).map(String);

  return [...baseArgs, ...passthroughArgs];
}

function buildDefaultTestRunnerArgs(options: MeasureOptions): string[] {
  if (options.testMatch && options.testRegex) {
    logger.error('Configuration options "testMatch" and "testRegex" cannot be used together.');
    process.exit(1);
  }

  const commonArgs = ['--runInBand'];

  if (options.testMatch) {
    return [...commonArgs, '--testMatch', ...options.testMatch];
  }

  if (options.testRegex) {
    return [...commonArgs, '--testRegex', ...options.testRegex];
  }

  return [...commonArgs, '--testMatch', ...DEFAULT_TEST_MATCH];
}
