import packageJson from '../../package.json';

describe('reassure CLI', () => {
  const originalArgv = process.argv;

  afterEach(() => {
    process.argv = originalArgv;
    jest.restoreAllMocks();
  });

  test('--version prints the CLI package version', () => {
    process.argv = ['node', 'reassure', '--version'];
    const consoleLogSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(process, 'exit').mockImplementation((() => undefined) as never);

    jest.isolateModules(() => {
      require('../bin');
    });

    expect(consoleLogSpy).toHaveBeenCalledWith(packageJson.version);
  });
});
