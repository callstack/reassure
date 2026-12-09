import { getNodeFlags } from '../node';

describe('getNodeFlags', () => {
  test('throws for Node.js older than 18', () => {
    expect(() => getNodeFlags(16)).toThrow();
    expect(() => getNodeFlags(16, 'render-count')).toThrow();
  });

  test('default mode on Node.js 18 disables optimizing compilers', () => {
    expect(getNodeFlags(18)).toEqual([
      '--expose-gc',
      '--no-concurrent-sweeping',
      '--max-old-space-size=4096',
      '--no-opt',
    ]);
  });

  test('default mode on Node.js 20+ limits optimization level', () => {
    expect(getNodeFlags(22)).toEqual([
      '--expose-gc',
      '--no-concurrent-sweeping',
      '--max-old-space-size=4096',
      '--max-opt=1',
    ]);
    expect(getNodeFlags(22, 'default')).toEqual(getNodeFlags(22));
  });

  test.each([18, 20, 22])('render-count mode on Node.js %i keeps only GC and memory flags', (version) => {
    expect(getNodeFlags(version, 'render-count')).toEqual(['--expose-gc', '--max-old-space-size=4096']);
  });
});
