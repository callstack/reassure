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

  test('instruction-count mode keeps JS in the interpreter without --jitless and fixes the young generation', () => {
    const flags = getNodeFlags('instruction-count');

    expect(flags).toEqual(expect.arrayContaining(['--expose-gc', '--no-opt', '--no-maglev', '--no-sparkplug']));
    expect(flags).toEqual(expect.arrayContaining(['--single-threaded', '--predictable', '--no-incremental-marking']));
    expect(flags).toEqual(expect.arrayContaining(['--min-semi-space-size=128', '--max-semi-space-size=128']));
    // --jitless would turn off WebAssembly, which Jest setups need.
    expect(flags).not.toContain('--jitless');
    expect(flags).not.toContain('--max-opt=1');
  });
});
