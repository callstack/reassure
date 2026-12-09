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

export let config = defaultConfig;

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
  config = {
    ...defaultConfig,
    ...customConfig,
  };
}

export function resetToDefaults() {
  config = defaultConfig;
}
