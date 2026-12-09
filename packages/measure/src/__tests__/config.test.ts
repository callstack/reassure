import { configure, getDefaultRuns, getDefaultWarmupRuns, getMode, readEnvFlag, resetToDefaults } from '../config';

afterEach(() => {
  delete process.env.REASSURE_TEST_FLAG;
  delete process.env.REASSURE_MODE;
  resetToDefaults();
});

test.each([
  ['true', true],
  ['1', true],
  ['false', false],
  ['0', false],
  ['', false],
  [undefined, false],
])('readEnvFlag reads %p as %p on each call', (value, expected) => {
  if (value === undefined) {
    delete process.env.REASSURE_TEST_FLAG;
  } else {
    process.env.REASSURE_TEST_FLAG = value;
  }

  expect(readEnvFlag('REASSURE_TEST_FLAG')).toBe(expected);
});

describe('mode', () => {
  test('defaults to "default" mode', () => {
    expect(getMode()).toBe('default');
    expect(getDefaultRuns()).toBe(10);
    expect(getDefaultWarmupRuns()).toBe(1);
  });

  test('reads REASSURE_MODE on each call', () => {
    process.env.REASSURE_MODE = 'render-count';
    expect(getMode()).toBe('render-count');

    process.env.REASSURE_MODE = 'default';
    expect(getMode()).toBe('default');
  });

  test('falls back to "default" for unknown value', () => {
    const warnSpy = jest.spyOn(jest.requireActual('console') as Console, 'warn').mockImplementation(() => {});
    process.env.REASSURE_MODE = 'unknown';

    expect(getMode()).toBe('default');
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  test('render count mode uses 3 runs and 0 warmup runs by default', () => {
    process.env.REASSURE_MODE = 'render-count';
    expect(getDefaultRuns()).toBe(3);
    expect(getDefaultWarmupRuns()).toBe(0);
  });

  test('configure() values win over render count mode defaults', () => {
    process.env.REASSURE_MODE = 'render-count';
    configure({ runs: 4, warmupRuns: 2 });
    expect(getDefaultRuns()).toBe(4);
    expect(getDefaultWarmupRuns()).toBe(2);
  });

  test('partial configure() keeps render count mode defaults for other options', () => {
    process.env.REASSURE_MODE = 'render-count';
    configure({ runs: 4 });
    expect(getDefaultWarmupRuns()).toBe(0);
  });
});
