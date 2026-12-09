import { readEnvFlag } from '../config';

afterEach(() => {
  delete process.env.REASSURE_TEST_FLAG;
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
