import { mad, mean, median, std } from '../stats';

test('mean', () => {
  expect(mean([4])).toBe(4);
  expect(mean([1, 2, 6])).toBe(3);
});

test('std uses the sample standard deviation', () => {
  expect(std([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.13809, 5);
  expect(std([10, 12, 14])).toBe(2);
});

test('std of a single value is 0', () => {
  expect(std([5])).toBe(0);
});

test('median sorts by number and does not change the input', () => {
  const values = [10, 9, 100, 1];
  expect(median(values)).toBe(9.5);
  expect(median([10, 9, 100])).toBe(10);
  expect(values).toEqual([10, 9, 100, 1]);
});

test('mad', () => {
  expect(mad([1, 1, 2, 2, 4, 6, 9])).toBe(1);
  expect(mad([3, 3, 3])).toBe(0);
});

test('throws for an empty array', () => {
  for (const fn of [mean, std, median, mad]) {
    expect(() => fn([])).toThrow('empty array');
  }
});
