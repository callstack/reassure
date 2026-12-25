import { mean, std } from '../stats';

test('mean and sample standard deviation', () => {
  expect(mean([10, 12, 14])).toBe(12);
  expect(std([10, 12, 14])).toBe(2);
  expect(std([5])).toBe(0);
});

test('throws for an empty array', () => {
  expect(() => mean([])).toThrow('empty array');
  expect(() => std([])).toThrow('empty array');
});
