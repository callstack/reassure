export type TestingLibrary = 'react' | 'react-native' | { render: Render; cleanup: Cleanup };

export type Render = (component: React.ReactElement<any>) => any | Promise<any>;
export type Cleanup = () => void | Promise<void>;

type Config = {
  runs: number;
  warmupRuns: number;
  removeOutliers: boolean;
  /** Explicit output file. When not set, the file is resolved on each write, see `getOutputFile`. */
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

export let config = defaultConfig;

/**
 * Returns the file to write measurements to: explicit `outputFile` config, then the file chosen by the Reassure CLI
 * (`REASSURE_OUTPUT_FILE`), then the default.
 *
 * The env var is read on each call through a computed key on purpose. Build-time plugins that inline
 * `process.env.NAME` (e.g. `babel-plugin-transform-inline-environment-variables`) would otherwise bake the value
 * from the first run into Jest's transform cache, and later runs would write to the wrong file (issue #567).
 */
export function getOutputFile(): string {
  return config.outputFile ?? readEnv('REASSURE_OUTPUT_FILE') ?? DEFAULT_OUTPUT_FILE;
}

/** Reads an env var through a computed key, so build-time env inlining plugins cannot bake the value in. */
export function readEnv(name: string): string | undefined {
  return process.env[name] || undefined;
}

/** Returns true when the env var is set to `true` or `1`. */
export function readEnvFlag(name: string): boolean {
  const value = readEnv(name);
  return value === 'true' || value === '1';
}

export function configure(customConfig: Partial<Config>) {
  config = {
    ...defaultConfig,
    ...customConfig,
  };
}

export function resetToDefaults() {
  config = defaultConfig;
}
