import { countBy } from '../array';

test('countBy counts elements by key, sorted by key', () => {
  expect(countBy(['b/2', 'a/1', 'b/3'], (path) => path.split('/')[0])).toEqual([
    ['a', 1],
    ['b', 2],
  ]);
});
