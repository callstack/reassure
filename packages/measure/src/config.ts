import * as logger from '@callstack/reassure-logger';

export type TestingLibrary = 'react' | 'react-native' | { render: Render; cleanup: Cleanup };

export type Render = (component: React.ReactElement<any>) => any | Promise<any>;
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

export type Mode = 'default' | 'render-count';

const MODES: Mode[] = ['default', 'render-count'];

export let config = defaultConfig;

/** Values explicitly passed to `configure()`, used to tell them apart from defaults. */
let userConfig: Partial<Config> = {};

/**
 * Measurement mode, set by the Reassure CLI through the `REASSURE_MODE` env variable.
 * Unknown values fall back to `default` mode.
 */
export function getMode(): Mode {
  const value = readEnvAtRuntime('REASSURE_MODE');
  if (value === undefined) {
    return 'default';
  }

  if (MODES.includes(value as Mode)) {
    return value as Mode;
  }

  logger.warnOnce(`Unknown REASSURE_MODE value "${value}". Falling back to "default" mode.`);
  return 'default';
}

export function isRenderCountMode(): boolean {
  return getMode() === 'render-count';
}

/** Number of measured runs: `configure()` value, then mode default, then normal default. */
export function getDefaultRuns(): number {
  return userConfig.runs ?? (isRenderCountMode() ? RENDER_COUNT_MODE_DEFAULTS.runs : defaultConfig.runs);
}

/** Number of warmup runs: `configure()` value, then mode default, then normal default. */
export function getDefaultWarmupRuns(): number {
  return (
    userConfig.warmupRuns ?? (isRenderCountMode() ? RENDER_COUNT_MODE_DEFAULTS.warmupRuns : defaultConfig.warmupRuns)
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
  userConfig = { ...customConfig };
  config = {
    ...defaultConfig,
    ...customConfig,
  };
}

export function resetToDefaults() {
  userConfig = {};
  config = defaultConfig;
}
