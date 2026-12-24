import { assertSupportedNodeVersion, getNodeFlags, MIN_NODE_VERSION, UnsupportedNodeVersionError } from '../node';

describe('assertSupportedNodeVersion', () => {
  test.each(['18.20.5', '20.18.3', '22.11.0', '22.11.9'])('throws for Node.js %s', (version) => {
    expect(() => assertSupportedNodeVersion(version)).toThrow(
      `Node.js version ${MIN_NODE_VERSION} or higher is required to run performance tests (current: ${version})`
    );
    expect(() => assertSupportedNodeVersion(version)).toThrow(UnsupportedNodeVersionError);
  });

  test.each(['22.12.0', '22.20.1', '24.0.0'])('accepts Node.js %s', (version) => {
    expect(() => assertSupportedNodeVersion(version)).not.toThrow();
  });
});

describe('getNodeFlags', () => {
  test('default mode limits optimization level', () => {
    expect(getNodeFlags()).toEqual([
      '--expose-gc',
      '--no-concurrent-sweeping',
      '--max-old-space-size=4096',
      '--max-opt=1',
    ]);
    expect(getNodeFlags('default')).toEqual(getNodeFlags());
  });

  test('render-count mode keeps only the memory flag', () => {
    expect(getNodeFlags('render-count')).toEqual(['--max-old-space-size=4096']);
  });
});
