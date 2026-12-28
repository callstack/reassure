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

export type Mode = 'default' | 'render-count' | 'instruction-count';

const RENDER_COUNT_MODE_WARMUP_RUNS = 0;

const DEFAULT_RUNS: Record<Mode, number> = {
  default: defaultConfig.runs,
  'render-count': 3,
  'instruction-count': 5,
};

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

export function getDefaultRemoveOutliers(): boolean {
  return explicitlyConfiguredValues.removeOutliers ?? (isInstructionCountMode() ? false : defaultConfig.removeOutliers);
}

export function getDefaultRuns(): number {
  return explicitlyConfiguredValues.runs ?? DEFAULT_RUNS[getMode()];
}

export function getDefaultWarmupRuns(): number {
  return (
    explicitlyConfiguredValues.warmupRuns ??
    (isRenderCountMode() ? RENDER_COUNT_MODE_WARMUP_RUNS : defaultConfig.warmupRuns)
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
