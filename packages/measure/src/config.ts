import * as logger from '@callstack/reassure-logger';

export type TestingLibrary = 'react' | 'react-native' | { render: Render; cleanup: Cleanup };

// oxlint-disable-next-line typescript/no-explicit-any -- `unknown` would break the custom render functions of users
export type Render = (component: React.ReactElement<any>) => any;
export type Cleanup = () => void | Promise<void>;

type Config = {
  runs: number;
  warmupRuns: number;
  removeOutliers: boolean;
  outputFile?: string;
  testingLibrary?: TestingLibrary;
};

const defaultConfig: Config = {
  runs: 10,
  warmupRuns: 1,
  removeOutliers: true,
  outputFile: undefined,
  testingLibrary: undefined,
};

const DEFAULT_OUTPUT_FILE = '.reassure/current.perf';

const RENDER_COUNT_MODE_DEFAULTS = {
  runs: 3,
  warmupRuns: 0,
} as const;

export type Mode = 'default' | 'render-count' | 'instruction-count';

const MODES: Mode[] = ['default', 'render-count', 'instruction-count'];

export let config = defaultConfig;

let explicitlyConfiguredValues: Partial<Config> = {};

export function getMode(): Mode {
  const value = readEnvAtRuntime('REASSURE_MODE');
  if (value === undefined) {
    return 'default';
  }

  const mode = MODES.find((knownMode) => knownMode === value);
  if (mode) {
    return mode;
  }

  logger.warnOnce(`Unknown REASSURE_MODE value "${value}". Falling back to "default" mode.`);
  return 'default';
}

export function isRenderCountMode(): boolean {
  return getMode() === 'render-count';
}

export function isInstructionCountMode(): boolean {
  return getMode() === 'instruction-count';
}

/**
 * Instruction counts barely vary between runs, so a run that looks like an outlier is real work (e.g. a GC), and
 * dropping it in one process but not in another moves the mean. Keep all runs unless configured otherwise.
 */
export function getDefaultRemoveOutliers(): boolean {
  return explicitlyConfiguredValues.removeOutliers ?? (isInstructionCountMode() ? false : defaultConfig.removeOutliers);
}

export function getDefaultRuns(): number {
  return (
    explicitlyConfiguredValues.runs ?? (isRenderCountMode() ? RENDER_COUNT_MODE_DEFAULTS.runs : defaultConfig.runs)
  );
}

export function getDefaultWarmupRuns(): number {
  return (
    explicitlyConfiguredValues.warmupRuns ??
    (isRenderCountMode() ? RENDER_COUNT_MODE_DEFAULTS.warmupRuns : defaultConfig.warmupRuns)
  );
}

export function getOutputFile(): string {
  return config.outputFile ?? readEnvAtRuntime('REASSURE_OUTPUT_FILE') ?? DEFAULT_OUTPUT_FILE;
}

function readEnvAtRuntime(name: string): string | undefined {
  return process.env[name] || undefined;
}

export function readEnvFlag(name: string): boolean {
  const value = readEnvAtRuntime(name);
  return value === 'true' || value === '1';
}

export function configure(customConfig: Partial<Config>) {
  explicitlyConfiguredValues = { ...customConfig };
  config = {
    ...defaultConfig,
    ...customConfig,
  };
}

export function resetToDefaults() {
  explicitlyConfiguredValues = {};
  config = defaultConfig;
}
