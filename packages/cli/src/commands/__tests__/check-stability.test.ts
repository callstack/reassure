import * as logger from '@callstack/reassure-logger';
import * as nodeUtils from '../../utils/node';
import { run } from '../check-stability';
import * as measureCommand from '../measure';

jest.mock('@callstack/reassure-logger', () => ({
  ...jest.requireActual('@callstack/reassure-logger'),
  error: jest.fn(),
}));

describe('check-stability command', () => {
  beforeEach(() => {
    process.exitCode = undefined;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.exitCode = undefined;
  });

  it('reports an unsupported Node.js version once and does not run measurements', async () => {
    const unsupportedVersionMessage = `Node.js version ${nodeUtils.MIN_NODE_VERSION} or higher is required to run performance tests (current: 22.11.0)`;
    const realAssertSupportedNodeVersion = nodeUtils.assertSupportedNodeVersion;
    jest.spyOn(nodeUtils, 'assertSupportedNodeVersion').mockImplementation(() => {
      realAssertSupportedNodeVersion('22.11.0');
    });
    const measureSpy = jest.spyOn(measureCommand, 'run');
    jest.mocked(logger.error).mockClear();

    await run({ silent: true, verbose: false });

    expect(process.exitCode).toBe(1);
    expect(jest.mocked(logger.error)).toHaveBeenCalledTimes(1);
    expect(jest.mocked(logger.error).mock.calls.flat().join('\n')).toContain(unsupportedVersionMessage);
    expect(measureSpy).not.toHaveBeenCalled();
  });
});
